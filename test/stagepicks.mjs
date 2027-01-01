// StagePicks (moonglass-448, decision 0237) on the demo's Stage. A thing of the playing scene pointed at, picked where it
// is, held while the rest plays, and carried on from where it was let go; carried, pulled and nudged by the pointer and
// the keys alone; on the SVG's sheet, in a field of small numbers with a step: snapped, several together, a turned one, a
// locked one, a slanting line, refused at once and late, a second change before the answer, Esc, a thing dropped on it;
// inside a ZoomArea at 50% and 200%; by a finger, which scrolls the page from the ground alone; in a small window at a
// device ratio of 1.25; no frame asked for and nothing asked of the app at rest; flat, dark and light. The shot
// `stage-picks`; with --shots, the turned outline light and dark and a short film in `test/out/`.
//
//   node test/stagepicks.mjs [address] [--accept] [--shots]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { mkdirSync, writeFileSync } from 'node:fs';
import { baselines } from '../src/check/baseline.mjs';
import { framesAsked, launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { moving } from './movingpng.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const shooting = process.argv.includes('--shots') || process.argv.includes('--accept');
const { said, end } = reporter();
const pictures = baselines('stagepicks', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-stage';
const FIELDS = { Scene: [1000, 600], Sheet: [1.6, 1] };
const errors = [];

async function open({ width = 1280, height = 900, ratio = 1, scheme = 'dark', tier = 'full', touch = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: ratio, colorScheme: scheme, reducedMotion: 'reduce', hasTouch: touch });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=${tier}`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const command = async (name) => {
    await page.keyboard.press('Control+k');
    await page.waitForSelector('.mg-palette-field');
    await page.keyboard.type(name);
    await page.waitForFunction((name) => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === name, name, { timeout: 5000 });
    await page.keyboard.press('Enter');
    await viewOpened(page, { letGo: true });
    await page.waitForFunction(() => !document.querySelector('.mg-palette:not([data-presence="leaving"])'), null, { timeout: 5000 }).catch(() => {});
  };
  // The demo keeps a look of its own, so light is asked for by its command.
  if (scheme === 'light') await command('Theme: light');
  await command('Open view: Stage');

  const stage = (label) => `${view} .mg-stagepicks[aria-label="${label}"]`;
  const frames = (n = 4) => page.evaluate(async (n) => { while (n--) await new Promise(requestAnimationFrame); }, n);
  const until = async (check, ms = 3000) => {
    for (const ending = Date.now() + ms; Date.now() < ending; await page.waitForTimeout(30)) if (await check()) return true;
    return check();
  };
  /** A point of a stage's field on the screen, and how many screen pixels a unit is. */
  const at = (label, x, y) =>
    page.locator(stage(label)).evaluate((element, [x, y, width, height]) => {
      // The two stages stand one under the other in a narrow view: this one is brought whole into it.
      element.closest('.demo-stage-box').scrollIntoView({ block: 'nearest' });
      const rect = element.getBoundingClientRect();
      const scaled = rect.width / element.offsetWidth;
      const scale = Math.min(element.offsetWidth / width, element.offsetHeight / height);
      return { x: rect.left + ((element.offsetWidth - width * scale) / 2 + x * scale) * scaled, y: rect.top + ((element.offsetHeight - height * scale) / 2 + y * scale) * scaled, zoom: scale * scaled };
    }, [x, y, ...FIELDS[label]]);
  const model = () => page.locator(`${view} [data-said="model"]`).textContent().then(JSON.parse);
  const log = () => page.locator(`${view} [data-said="log"]`).textContent().then(JSON.parse);
  const held = async (id) => (await model()).sheet.find((one) => one.id === id).box;
  const places = () => page.locator(`${view} .demo-stage-scene`).evaluate((element) => element.places());
  const place = async (id) => (await places()).find((one) => one.id === id).box;
  const middle = async (label, box) => at(label, box.x + box.width / 2, box.y + box.height / 2);
  const boxOf = (selector) => page.locator(selector).first().boundingBox();
  const chosen = (label) => `${stage(label)} .mg-marks-selected`;
  /** Carries from a point of the screen by so many pixels, without letting go where `keep`. */
  const drag = async (from, dx, dy, { keep = false } = {}) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + dx, from.y + dy, { steps: 8 });
    await frames();
    if (!keep) await page.mouse.up();
    await frames();
  };
  const press = async (selector) => {
    await page.click(`${view} ${selector}`);
    await frames(6);
  };
  return { page, context, stage, frames, until, at, model, log, held, places, place, middle, boxOf, chosen, drag, press };
}

const near = (a, b, within = 1.5) => Math.abs(a - b) <= within;
const sameBox = (a, b) => ['x', 'y', 'width', 'height'].every((side) => Math.abs(a[side] - b[side]) < 1e-6);

// Larger and smaller by the keys alone (moonglass-451).
async function sizedByKeys() {
  const s = await open();
  const { page } = s;
  await s.frames(10);
  // The keys the stage leaves to what is round it are heard here; the ones it takes are not.
  await page.evaluate(() => {
    window.heard = [];
    window.addEventListener('keydown', (event) => window.heard.push(`${event.ctrlKey ? 'Control+' : ''}${event.metaKey ? 'Meta+' : ''}${event.altKey ? 'Alt+' : ''}${event.key}`));
  });
  const heard = () => page.evaluate(() => window.heard.splice(0).filter((key) => !/(Control|Meta|Alt|Shift)$/.test(key)));
  const key = async (name) => {
    await page.keyboard.press(name);
    await s.frames(8);
  };
  const words = (label) => page.locator(`${s.stage(label)} .mg-stagepicks-said`).textContent();
  const refusal = () => page.locator(`${s.stage('Sheet')} .mg-stagepicks-refused`);
  const width = async (id) => (await s.held(id)).width;
  const height = async (id) => (await s.held(id)).height;
  const steps = async () => (await s.model()).steps;
  const close = (a, b) => near(a, b, 1e-9);
  /** The stage given the keyboard with the thing chosen that stands so far down its list, from nothing chosen. */
  const pick = async (label, at) => {
    await page.locator(s.stage(label)).focus();
    await key('Escape');
    for (let i = 0; i < at; i += 1) await key('PageDown');
    await heard();
  };

  await pick('Sheet', 1);
  let was = await s.held('card');
  await key('Control+ArrowRight');
  let now = await s.held('card');
  said(close(now.width, was.width + .01) && now.x === was.x && now.y === was.y && now.height === was.height, `Ctrl and → makes it one step wider, its corner staying (${now.width})`);
  said((await s.log()).at(-1) === 'Resize card' && (await steps()) === 1, 'and the app is told once, as one step');
  said((await words('Sheet')) === 'Card, 0.41 by 0.28', `its size is read out (${await words('Sheet')})`);
  await key('Control+ArrowLeft');
  said(close(await width('card'), was.width), 'Ctrl and ← makes it a step narrower');
  await key('Control+ArrowDown');
  said(close(await height('card'), was.height + .01), 'Ctrl and ↓ makes it a step taller');
  await key('Control+ArrowUp');
  said(close(await height('card'), was.height), 'Ctrl and ↑ makes it a step shorter');
  await key('Control+Shift+ArrowRight');
  await key('Meta+Shift+ArrowDown');
  now = await s.held('card');
  said(close(now.width, was.width + .1) && close(now.height, was.height + .1), `ten steps with Shift, and ⌘ does as Ctrl (${now.width} by ${now.height})`);
  said((await heard()).length === 0, 'the keys taken go no further');
  await page.locator(`${view} [data-act="undo"]`).click();
  await s.frames(8);
  said(close(await height('card'), was.height) && close(await width('card'), was.width + .1), 'Undo takes back one press');

  await pick('Sheet', 1);
  let told = (await s.log()).length;
  const outline = async () => (await s.boxOf(s.chosen('Sheet'))).width;
  await key('Alt+Control+ArrowRight');
  await key('Control+End');
  said((await s.log()).length === told && (await heard()).join(' ') === 'Control+Alt+ArrowRight Control+End' && (await words('Sheet')) === 'Card, 1 of 5', 'Ctrl with Alt, and Ctrl with another key, go on as ever');
  await key('Escape');
  await heard();
  await key('Control+ArrowRight');
  said((await s.log()).length === told && (await heard()).join() === 'Control+ArrowRight', 'with nothing chosen Ctrl and an arrow go on');
  await key('PageDown');
  const disc = await s.middle('Sheet', await s.held('disc'));
  await page.keyboard.down('Shift');
  await page.mouse.click(disc.x, disc.y);
  await page.keyboard.up('Shift');
  await s.frames(6);
  await heard();
  await key('Control+ArrowRight');
  said((await page.locator(s.chosen('Sheet')).count()) === 2 && (await s.log()).length === told && (await heard()).join() === 'Control+ArrowRight', 'and with several chosen too');

  // The disc keeps its shape, and stops at eight steps.
  await pick('Sheet', 3);
  was = await s.held('disc');
  await key('Control+Shift+ArrowDown');
  now = await s.held('disc');
  said(close(now.width, was.width + .1) && close(now.height, was.height + .1) && now.x === was.x && now.y === was.y, `a circle grows as a whole (${now.width} by ${now.height})`);
  await key('Control+ArrowLeft');
  said(close(await width('disc'), now.width - .01) && close(await height('disc'), now.height - .01), 'and shrinks as a whole');
  for (let i = 0; i < 4; i += 1) await key('Control+Shift+ArrowLeft');
  said(close(await width('disc'), .08) && close(await height('disc'), .08), `no smaller than eight steps (${await width('disc')})`);
  told = (await s.log()).length;
  await heard();
  await key('Control+ArrowUp');
  said((await s.log()).length === told && (await words('Sheet')) === 'Disc: as small as it gets' && (await heard()).length === 0, `at its smallest it is said why, and the key is taken (${await words('Sheet')})`);

  for (const [at, id, name] of [[5, 'pin', 'Pin: locked'], [2, 'tilted', 'Tilted: turned, its size stays']]) {
    await pick('Sheet', at);
    was = await s.held(id);
    told = (await s.log()).length;
    await key('Control+Shift+ArrowRight');
    said(sameBox(await s.held(id), was) && (await s.log()).length === told && (await words('Sheet')) === name && (await heard()).length === 0, `nothing changes and it is said why (${await words('Sheet')})`);
  }

  // Something in the hand: the keys do nothing.
  await pick('Sheet', 1);
  was = await s.held('card');
  told = (await s.log()).length;
  const grip = await s.at('Sheet', was.x + .03, was.y + was.height - .06);
  await s.drag(grip, 30, 30, { keep: true });
  await key('Control+ArrowRight');
  said((await s.log()).length === told, 'while a thing is in the hand the keys change nothing');
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await s.frames(6);

  // Three presses before the first answer.
  await s.press('[data-act="late"]');
  await pick('Sheet', 1);
  was = await s.held('card');
  const before = await steps();
  told = (await s.log()).length;
  const small = await outline();
  const unit = (await s.at('Sheet', 0, 0)).zoom / 100;
  for (let i = 0; i < 3; i += 1) await key('Control+ArrowRight');
  said((await s.log()).length === told + 3 && near(await outline(), small + 3 * unit, 1) && close(await width('card'), was.width), 'three presses before an answer are three changes, each from the size last told');
  await s.until(async () => (await steps()) === before + 3, 6000);
  await s.frames(8);
  said(close(await width('card'), was.width + .03) && near(await outline(), small + 3 * unit, 1), 'and all three are kept');
  await page.locator(`${view} [data-act="undo"]`).click();
  await s.frames(8);
  said(close(await width('card'), was.width + .02), 'each of them one step of Undo');

  // The first refused: the later ones stand.
  await pick('Sheet', 1);
  was = await s.held('card');
  await page.locator(`${view} .demo-stage-scene`).evaluate((element) => (element.refuseNext = true));
  const third = await steps();
  await key('Control+ArrowRight');
  await key('Control+ArrowRight');
  await s.until(async () => (await steps()) === third + 1, 6000);
  await s.frames(8);
  said(close(await width('card'), was.width + .02) && (await refusal().textContent()) === 'Not this one.', `refused the first, the second still stands (${await width('card')})`);
  await s.press('[data-act="late"]');

  // A dot dropped into the grey strip, where every change is refused.
  const sheetAt = await page.locator(s.stage('Sheet')).boundingBox();
  await page.dragAndDrop(`${view} [data-act="chip"]`, s.stage('Sheet'), { targetPosition: { x: 30, y: sheetAt.height / 2 } });
  await s.frames(6);
  const dot = (await s.model()).sheet.at(-1);
  for (const late of [false, true]) {
    if (late) await s.press('[data-act="late"]');
    await pick('Sheet', (await s.model()).sheet.length);
    const small = await outline();
    await key('Control+Shift+ArrowRight');
    if (late) await s.until(async () => (await refusal().count()) > 0, 6000);
    await s.frames(8);
    said(sameBox(await s.held(dot.id), dot.box) && (await refusal().textContent()) === 'Nothing may stand in the grey strip.' && near(await outline(), small, 1), `refused ${late ? 'late' : 'at once'}, it is said and the old size is back`);
  }
  await s.press('[data-act="late"]');

  // While the stage plays.
  await s.press('[data-act="play"]');
  const sized = async (id) => (await s.model()).scene[id];
  await pick('Scene', 3);
  let goer = await sized('crate');
  await key('Control+ArrowRight');
  let after = await sized('crate');
  said(near(after.width, goer.width + 1, .01) && near(after.height, goer.height, .01), `while the stage plays a box is made wider (${after.width} by ${after.height})`);
  said(/^Crate, 151 by 100$/.test(await words('Scene')), `and its size is read out (${await words('Scene')})`);
  await key('Control+Shift+ArrowUp');
  said(near((await sized('crate')).height, goer.height - 10, .01), 'and shorter');
  await pick('Scene', 2);
  goer = await sized('ball');
  await key('Control+Shift+ArrowRight');
  after = await sized('ball');
  said(near(after.width, goer.width + 10, .01) && near(after.height, goer.height + 10, .01), `a circle in motion grows as a whole (${after.width} by ${after.height})`);
  await pick('Scene', 4);
  const size = async () => (await s.place('sign'));
  const words0 = await size();
  await key('Control+Shift+ArrowDown');
  const words1 = await size();
  said(words1.height > words0.height && near(words1.width / words1.height, words0.width / words0.height, .05), `words grow as a whole and keep their shape (${words0.width} by ${words0.height}, ${words1.width} by ${words1.height})`);
  await s.press('[data-act="play"]');

  // Inside a ZoomArea: Alt and an arrow still pan it, Ctrl and an arrow do not.
  await s.press('[data-act="zoomed"]');
  const transform = () => page.locator(`${view} .demo-stage-content`).evaluate((element) => element.style.transform);
  await pick('Sheet', 1);
  was = await s.held('card');
  let stood = await transform();
  await key('Control+ArrowRight');
  said(close(await width('card'), was.width + .01) && (await transform()) === stood, 'inside a ZoomArea Ctrl and an arrow size the thing and pan nothing');
  told = (await s.log()).length;
  await key('Alt+ArrowRight');
  said((await transform()) !== stood && (await s.log()).length === told, 'and Alt and an arrow still pan it');
  await s.context.close();
}

try {
  const s = await open();
  const { page } = s;
  await s.frames(10);

  // At rest: no frame asked for, and the app not asked what is there.
  const asked = () => page.locator(`${view} .demo-stage-scene`).evaluate((element) => element.asked);
  const before = await asked();
  const rest = await framesAsked(page, 500);
  said(rest.asked === 0 && (await asked()) === before, `at rest no frame is asked for and nothing of the app (${rest.asked} frames, asked ${before} then ${await asked()})`);

  const post = await s.middle('Scene', await s.place('post'));
  await page.mouse.move(post.x, post.y);
  await s.frames();
  said((await page.locator(`${s.stage('Scene')} .mg-marks-hover .mg-marks-name`).textContent()) === 'Post', 'pointing at a thing outlines it with its name');

  // The scene playing: picked where it is, and held while the rest goes on.
  await s.press('[data-act="play"]');
  const ball = await s.middle('Scene', await s.place('ball'));
  await page.mouse.click(ball.x, ball.y);
  await s.frames();
  const first = await s.boxOf(s.chosen('Scene'));
  await page.waitForTimeout(500);
  const later = await s.boxOf(s.chosen('Scene'));
  said(!!first && Math.hypot(later.x - first.x, later.y - first.y) > 5, 'a thing in motion is picked, and its outline goes along with it');

  const film = [];
  const shot = async () => shooting && film.push(await page.locator(`${view} .demo-stage-scene`).screenshot());
  for (let i = 0; i < 4; i += 1, await page.waitForTimeout(100)) await shot();
  const taken = await s.middle('Scene', await s.place('ball'));
  const target = await s.at('Scene', 650, 150);
  await page.mouse.move(taken.x, taken.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i += 1) {
    await page.mouse.move(taken.x + ((target.x - taken.x) * i) / 8, taken.y + ((target.y - taken.y) * i) / 8);
    await s.frames(3);
    await shot();
  }
  const heldAt = await s.boxOf(s.chosen('Scene'));
  const crate = await s.place('crate');
  await page.waitForTimeout(400);
  await shot();
  const stillAt = await s.boxOf(s.chosen('Scene'));
  said(near(heldAt.x, stillAt.x) && near(heldAt.y, stillAt.y), 'while it is held the thing stays where the hand has it');
  said(!sameBox(crate, await s.place('crate')), 'and the rest plays on');
  said(near((await s.middle('Scene', await s.place('ball'))).x, stillAt.x + stillAt.width / 2, 4), 'the app is told where to draw it, and does');
  await page.mouse.up();
  await s.frames();
  said((await s.log()).at(-1) === 'Move ball' && (await s.model()).steps === 1, 'let go, the app is told once and keeps it as one step');
  const landed = await s.boxOf(s.chosen('Scene'));
  said(Math.hypot(landed.x - stillAt.x, landed.y - stillAt.y) < 30, 'and it plays on from where it was put');
  for (let i = 0; i < 6; i += 1, await page.waitForTimeout(100)) await shot();
  const back = await s.middle('Scene', await s.place('crate'));
  await s.drag(back, 60, 0, { keep: true });
  await page.waitForTimeout(300);
  await page.mouse.move(back.x, back.y);
  await s.frames();
  await page.mouse.up();
  await s.frames();
  said((await s.log()).at(-1) === 'Move crate', 'let go just where it was taken while the stage plays, it is told too');
  await s.press('[data-act="play"]');
  if (film.length) {
    mkdirSync('test/out', { recursive: true });
    writeFileSync('test/out/stagepicks-film.png', moving(film, 140));
  }

  // Stopped: carried, pulled, and by the keys alone.
  const crateAt = await s.place('crate');
  const from = await s.middle('Scene', crateAt);
  await s.drag(from, 40, -30);
  const carried = await s.place('crate');
  said(near((carried.x - crateAt.x) * from.zoom, 40, 7) && near((carried.y - crateAt.y) * from.zoom, -30, 7), 'a thing carried lands where it was put');
  const corner = await s.at('Scene', carried.x + carried.width, carried.y + carried.height);
  await s.drag(corner, 30, 20);
  const pulled = await s.place('crate');
  said((await s.log()).at(-1) === 'Resize crate' && pulled.width > carried.width && pulled.height > carried.height && near(pulled.x, carried.x, 0.5), 'pulled from its corner it grows, the other corner staying');
  await s.press('[data-act="undo"]');
  said(sameBox(await s.place('crate'), carried), 'Undo takes the pull back as one step');

  await page.locator(s.stage('Scene')).focus();
  await page.keyboard.press('Escape');
  await page.keyboard.press('PageDown');
  await s.frames();
  const words = () => page.locator(`${s.stage('Scene')} .mg-stagepicks-said`).textContent();
  said((await words()) === 'Post, 1 of 4', `Page Down chooses the first and says it (${await words()})`);
  await page.keyboard.press('PageDown');
  await page.keyboard.press('PageDown');
  await s.frames();
  const keyed = await s.place('crate');
  await page.keyboard.press('ArrowRight');
  // The next key once the stage has drawn the first: what is there now is what it draws.
  await s.frames(6);
  await page.keyboard.press('Shift+ArrowDown');
  await s.frames(6);
  said(/^Crate, -?\d+ by -?\d+$/.test(await words()), `where it stands is said in whole units (${await words()})`);
  const nudged = await s.place('crate');
  said(near(nudged.x - keyed.x, 1, 0.01) && near(nudged.y - keyed.y, 10, 0.01), `the arrows move it a unit, ten with Shift (${nudged.x - keyed.x}, ${nudged.y - keyed.y})`);
  await page.keyboard.press('Escape');
  await s.frames();
  said((await page.locator(s.chosen('Scene')).count()) === 0 && (await words()) === 'Nothing chosen', 'Esc lets the choice go');
  await page.keyboard.press('Tab');
  said(await page.locator(s.stage('Scene')).evaluate((element) => !element.contains(document.activeElement)), 'Tab leaves the stage in one press');

  // The sheet: a field 1.6 by 1, moved in hundredths.
  const card = await s.held('card');
  let point = await s.middle('Sheet', card);
  await s.drag(point, 43, 29);
  const moved = await s.held('card');
  said(moved.x !== card.x && near(moved.x * 100, Math.round(moved.x * 100), 1e-6) && near((moved.x - card.x) * point.zoom, 43, 7), `in a field of small numbers a thing is carried in its steps (${moved.x}, ${moved.y})`);
  const line = await s.boxOf(`${s.chosen('Sheet')}`);
  const handle = await s.boxOf(`${s.stage('Sheet')} .mg-marks-handle`);
  said(near(handle.width, 8, 0.2) && line.width > 50, `its outline and handles are drawn in screen pixels (${handle.width} wide)`);

  const disc = await s.held('disc');
  point = await s.middle('Sheet', disc);
  await s.drag(point, (moved.x - disc.x) * point.zoom + 3, 0, { keep: true });
  said((await page.locator(`${s.stage('Sheet')} .mg-marks-guide`).count()) > 0, 'near another’s edge a guide is drawn');
  await page.mouse.up();
  await s.frames();
  said(near((await s.held('disc')).x, moved.x, 1e-9), 'and it is brought onto that edge');

  await page.keyboard.down('Shift');
  point = await s.middle('Sheet', await s.held('card'));
  await page.mouse.click(point.x, point.y);
  await page.keyboard.up('Shift');
  await s.frames();
  said((await page.locator(s.chosen('Sheet')).count()) === 2, 'Shift adds to what is chosen');
  const both = [await s.held('card'), await s.held('disc')];
  await s.drag(point, 60, 0);
  const after = [await s.held('card'), await s.held('disc')];
  said(after[0].x > both[0].x && near(after[0].x - both[0].x, after[1].x - both[1].x, 1e-9), 'several are carried together');

  const tilted = await s.held('tilted');
  point = await s.middle('Sheet', tilted);
  await page.mouse.click(point.x, point.y);
  await s.frames();
  said((await page.locator(`${s.chosen('Sheet')} .mg-marks-ring`).count()) === 1 && (await page.locator(`${s.stage('Sheet')} .mg-marks-handle`).count()) === 0, 'a turned thing is outlined turned and has no handles');
  await s.drag(point, -20, 30);
  const turned = await s.held('tilted');
  said(turned.y > tilted.y && turned.width === tilted.width && turned.height === tilted.height, 'and it is carried, keeping its size');

  const pin = await s.held('pin');
  point = await s.middle('Sheet', pin);
  let told = (await s.log()).length;
  await s.drag(point, -50, -20);
  said(sameBox(await s.held('pin'), pin) && (await s.log()).length === told && (await page.locator(s.chosen('Sheet')).count()) === 1, 'a locked thing is chosen and not moved');

  const wire = await s.held('wire');
  const empty = await s.at('Sheet', wire.x + wire.width - 0.03, wire.y + wire.height - 0.03);
  await page.mouse.click(empty.x, empty.y);
  await s.frames();
  said((await page.locator(s.chosen('Sheet')).count()) === 0, 'the empty corner of a line’s box takes nothing, and a press on the ground lets go');

  // Esc, a refusal, and late answers: what is seen is what the app holds.
  const seen = async (id) => {
    const box = await s.held(id);
    // First, since asking where a point is may scroll the stage into view.
    const want = await s.at('Sheet', box.x, box.y);
    const outline = await s.boxOf(s.chosen('Sheet'));
    const drawn = await s.boxOf(`${s.stage('Sheet')} [data-thing="${id}"]`);
    return near(outline.x, want.x) && near(outline.y, want.y) && near(drawn.x, want.x, 2.5) && near(drawn.y, want.y, 2.5);
  };
  /** The card by its lower left corner, clear of the turned thing that has come to lie over it. */
  const grip = (box) => s.at('Sheet', box.x + 0.03, box.y + box.height - 0.06);
  const start = await s.held('card');
  point = await grip(start);
  told = (await s.log()).length;
  await s.drag(point, 50, 40, { keep: true });
  await page.keyboard.press('Escape');
  await s.frames();
  await page.mouse.up();
  said((await s.log()).length === told && (await seen('card')), 'Esc while dragging puts it back, and nothing is told');

  const refusal = () => page.locator(`${s.stage('Sheet')} .mg-stagepicks-refused`);
  await s.drag(await grip(start), -start.x * point.zoom + 5, 0);
  said((await refusal().textContent()) === 'Nothing may stand in the grey strip.' && (await seen('card')), 'a refusal is said at the foot, and the thing goes back');

  await s.press('[data-act="late"]');
  point = await grip(start);
  const stood = await s.at('Sheet', start.x, start.y);
  await s.drag(point, 40, 0);
  const waiting = await s.boxOf(s.chosen('Sheet'));
  said(sameBox(await s.held('card'), start) && near(waiting.x, stood.x + 40, 7), 'answered late, it is held where it was let go');
  await s.drag({ x: point.x + 40, y: point.y }, 0, 40, { keep: true });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await s.frames();
  said(near((await s.boxOf(s.chosen('Sheet'))).x, waiting.x), 'Esc in a second change goes back to where the first put it');
  await s.drag({ x: point.x + 40, y: point.y }, 0, 40);
  await s.until(async () => (await s.held('card')).y > start.y, 5000);
  await s.frames(8);
  const both2 = await s.held('card');
  said(both2.x > start.x && both2.y > start.y && (await seen('card')), 'a second change before the answer goes on from there, and both are kept');
  point = await grip(both2);
  await s.drag(point, -both2.x * point.zoom + 5, 0);
  await s.drag({ x: point.x - both2.x * point.zoom + 5, y: point.y }, 0, 20, { keep: true });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await s.until(async () => (await refusal().count()) > 0, 5000);
  await s.frames(8);
  said(sameBox(await s.held('card'), both2) && (await seen('card')), 'refused late, it goes back to what the app holds');
  await s.press('[data-act="late"]');

  const sheetAt = await page.locator(s.stage('Sheet')).boundingBox();
  await page.dragAndDrop(`${view} [data-act="chip"]`, s.stage('Sheet'), { targetPosition: { x: sheetAt.width / 2, y: 20 } });
  await s.frames(6);
  said((await s.log()).at(-1) === 'Drop Dot on the ground', `what is dragged in from beside is told with where (${(await s.log()).at(-1)})`);

  // The dot just dropped is taken away by Undo while it is held.
  const dot = (await s.model()).sheet.at(-1);
  point = await s.middle('Sheet', dot.box);
  told = (await s.log()).length;
  await s.drag(point, 30, 30, { keep: true });
  await page.locator(`${view} [data-act="undo"]`).evaluate((button) => button.click());
  await s.frames(10);
  await page.mouse.up();
  await s.frames();
  said((await s.log()).length === told && (await page.locator(s.chosen('Sheet')).count()) === 0, 'a thing taken away while it is held ends the drag, with nothing told and no outline');
  await page.locator(s.stage('Sheet')).focus();
  await page.keyboard.press('PageDown');
  await s.frames();
  said((await page.locator(`${s.stage('Sheet')} .mg-stagepicks-said`).textContent()).startsWith('Card, 1 of'), 'and the keys go on from the first');
  await page.keyboard.press('Escape');

  if (shooting) {
    point = await s.middle('Sheet', await s.held('tilted'));
    await page.mouse.move(point.x, point.y);
    await s.frames();
    await page.locator(s.stage('Sheet')).screenshot({ path: 'test/out/stagepicks-turned-hover-dark.png' });
    await page.mouse.click(point.x, point.y);
    await s.frames();
    await page.locator(s.stage('Sheet')).screenshot({ path: 'test/out/stagepicks-turned-chosen-dark.png' });
  }

  // Inside a ZoomArea, at half and at twice.
  await s.press('[data-act="zoomed"]');
  for (const scale of [0.5, 2]) {
    await s.press(`[data-zoom="${scale}"]`);
    const disc = await s.held('disc');
    // The area is panned until the thing is in its room.
    const room = await s.boxOf(`${view} .demo-stage-area`);
    let from = await s.middle('Sheet', disc);
    await page.mouse.move(room.x + room.width / 2, room.y + room.height / 2);
    await page.mouse.wheel(from.x - (room.x + room.width / 2), from.y - (room.y + room.height / 2));
    await s.frames(8);
    from = await s.middle('Sheet', disc);
    said(near(from.zoom, scale * 400, 0.5), `the stage stands at ${scale * 100}% (${from.zoom} pixels to a unit)`);
    await s.drag(from, 30, 20);
    const now = await s.held('disc');
    const handle = await s.boxOf(`${s.stage('Sheet')} .mg-marks-handle`);
    said(near((now.x - disc.x) * from.zoom, 30, 7) && near((now.y - disc.y) * from.zoom, 20, 7) && near(handle.width, 8, 0.2), `at ${scale * 100}% a thing lands where it was put, and a handle stays 8 px (${handle.width})`);
  }
  const transform = () => page.locator(`${view} .demo-stage-content`).evaluate((element) => element.style.transform);
  await page.keyboard.press('Escape');
  await s.frames();
  let was = await transform();
  await page.keyboard.press('ArrowLeft');
  await s.frames(6);
  said((await transform()) !== was, 'with nothing chosen an arrow goes on to the area, which pans');
  was = await transform();
  const room = await s.boxOf(`${view} .demo-stage-area`);
  const ground = await s.at('Sheet', 0.05, 0.05);
  await s.press('[data-zoom="0.5"]');
  const bare = await s.at('Sheet', 0.05, 0.9);
  was = await transform();
  await s.drag(bare, 25, 15);
  said((await transform()) !== was && room.width > 0 && ground.zoom > 0, 'a drag that begins on the ground pans the area');

  said((await unreachable(page)).length === 0, 'every command has a key or is in the palette');
  await s.context.close();

  await sizedByKeys();

  // A finger, in a small window: what is on a thing carries it, and the ground scrolls the page.
  const f = await open({ width: 700, height: 600, ratio: 1.25, touch: true });
  const cdp = await f.context.newCDPSession(f.page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y, id: 1 }] });
  const swipe = async (x, y, dx, dy) => {
    await touch('touchStart', x, y);
    for (let i = 1; i <= 8; i += 1) {
      await touch('touchMove', x + (dx * i) / 8, y + (dy * i) / 8);
      await f.frames(2);
    }
    await touch('touchEnd');
    await f.frames(20);
  };
  const scrolled = () => f.page.locator(view).evaluate((element) => element.scrollTop);
  await f.page.locator(f.stage('Sheet')).evaluate((element) => element.scrollIntoView({ block: 'center' }));
  await f.frames(8);
  let top = await scrolled();
  const card2 = await f.held('card');
  let finger = await f.middle('Sheet', card2);
  await swipe(finger.x, finger.y, 0, -40);
  const up = await f.held('card');
  said(up.y < card2.y && (await scrolled()) === top, `a finger that begins on a thing carries it and scrolls nothing (${card2.y} to ${up.y}, ${top} to ${await scrolled()})`);
  // Ten pixels under it, within a finger's reach.
  finger = await f.at('Sheet', up.x + up.width / 2, up.y + up.height);
  await f.page.keyboard.press('Escape');
  await f.frames();
  await swipe(finger.x, finger.y + 10, 30, 0);
  said((await f.held('card')).x > up.x, 'a finger takes a thing within 22 px where it hits none');
  top = await scrolled();
  const empty2 = await f.at('Sheet', 1.55, 0.5);
  told = (await f.log()).length;
  await swipe(empty2.x, empty2.y, 0, -80);
  said((await scrolled()) > top && (await f.log()).length === told, `a finger that begins on the ground scrolls the page (${top} to ${await scrolled()})`);
  await f.page.locator(f.stage('Scene')).evaluate((element) => element.scrollIntoView({ block: 'center' }));
  await f.frames(8);
  await f.press('[data-act="play"]');
  await f.page.locator(f.stage('Scene')).evaluate((element) => element.scrollIntoView({ block: 'center' }));
  await f.frames(8);
  finger = await f.middle('Scene', await f.place('ball'));
  const aim = await f.at('Scene', 600, 150);
  await swipe(finger.x, finger.y, aim.x - finger.x, aim.y - finger.y);
  said((await f.log()).at(-1) === 'Move ball', 'by a finger a thing in motion is picked and carried, in a small window');
  await f.context.close();

  // Light and flat.
  const l = await open({ scheme: 'light', tier: 'flat' });
  const leaning = await l.held('tilted');
  let on = await l.middle('Sheet', leaning);
  await l.page.mouse.move(on.x, on.y);
  await l.frames();
  said((await l.page.locator(`${l.stage('Sheet')} .mg-marks-hover .mg-marks-ring`).count()) === 1, 'light and flat, a turned thing pointed at is outlined turned');
  if (shooting) await l.page.locator(l.stage('Sheet')).screenshot({ path: 'test/out/stagepicks-turned-hover-light.png' });
  await l.page.mouse.click(on.x, on.y);
  await l.frames();
  if (shooting) await l.page.locator(l.stage('Sheet')).screenshot({ path: 'test/out/stagepicks-turned-chosen-light.png' });
  await l.context.close();

  const p = await open();
  on = await p.middle('Sheet', await p.held('card'));
  await p.page.mouse.click(on.x, on.y);
  await p.page.mouse.move(2, 2);
  await p.frames(8);
  await pictures.look(p.page, 'stage-picks');
  await p.context.close();

  said(errors.length === 0, `no errors on the page (${errors.join('; ')})`);
} finally {
  await browser.close();
}
process.exit(end('stagepicks'));
