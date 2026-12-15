// The Sketch canvas (moonglass-120, decision 0163) on the demo: two boxes and a text drawn by dragging, the text's words
// written; one box carried onto the other's edge by its box, the guide where they met said while it is carried; undo and
// redo by the keys and the row's buttons; a box resized from a handle onto another's edge; the fill changed by its
// swatch; the shapes list the app is given matching what is drawn, box for box. Then the keys alone: a tool by its
// letter, a box, a picture and a line drawn by the arrows and Enter, Tab from shape to shape and out, a shape moved and
// resized, Delete and undo, the grid. A seed put in and undone, a wrong one refused in its sentence; the slate rendered
// as a PNG with nothing fetched, its pixels the shapes'; nothing that eases with reduced motion. The shot `sketch-canvas`.
//
//   node test/sketchcanvas.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('sketchcanvas', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-sketch';
const stage = `${view} .mg-sketchcanvas-stage`;

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark', reducedMotion: 'reduce' });
  const errors = [];
  const fetched = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field');
  await page.keyboard.type('Open view: Sketch canvas');
  await page.waitForFunction(() => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === 'Open view: Sketch canvas', null, { timeout: 5000 });
  await page.keyboard.press('Enter');
  await viewOpened(page);
  await page.waitForSelector(stage);
  await page.waitForFunction(() => !document.querySelector('.mg-palette:not([data-presence="leaving"])'), null, { timeout: 5000 }).catch(() => {});

  const slate = await page.locator(stage).boundingBox();
  const at = (x, y) => [slate.x + x, slate.y + y];
  const shapes = () => page.locator(`${view} [data-said="shapes"]`).textContent().then((text) => JSON.parse(text || '[]'));
  const shapeOf = async (id) => (await shapes()).find((one) => one.id === id);
  const saidLine = () => page.locator(`${view} .mg-sketchcanvas-said`).textContent();
  const until = async (check, ms = 3000) => {
    for (const ending = Date.now() + ms; Date.now() < ending; await page.waitForTimeout(30)) if (await check()) return true;
    return check();
  };
  const drag = async (from, to) => {
    await page.mouse.move(...at(...from));
    await page.mouse.down();
    await page.mouse.move(...at(...to), { steps: 6 });
    await page.mouse.up();
  };
  const tool = (name) => page.click(`${view} .mg-sketchcanvas-tool[aria-label="${name}"]`);
  /** Each shape given beside the box the slate draws it in, for those that differ. */
  const drawnApart = () =>
    page.evaluate((stage) => {
      const ground = document.querySelector(stage).getBoundingClientRect();
      const list = JSON.parse(document.querySelector('.mg-view:not([hidden]) .demo-sketch [data-said="shapes"]').textContent || '[]');
      const apart = [];
      for (const one of list) {
        const element = document.querySelector(`${stage} [data-shape="${one.id}"]`);
        if (!element) {
          apart.push(`${one.id} not drawn`);
          continue;
        }
        const box = element.getBoundingClientRect();
        const pad = one.kind === 'line' ? 6 : 0;
        const want = [Math.min(one.x, one.x + one.w) - pad, Math.min(one.y, one.y + one.h) - pad, Math.abs(one.w) + pad * 2, Math.abs(one.h) + pad * 2];
        const seen = [box.left - ground.left, box.top - ground.top, box.width, box.height];
        if (want.some((n, i) => Math.abs(n - seen[i]) > 0.5)) apart.push(`${one.id} ${want.join(',')} drawn ${seen.map((n) => n.toFixed(1)).join(',')}`);
        if (one.kind !== 'line' && getComputedStyle(element).backgroundColor === '') apart.push(`${one.id} has no ground`);
      }
      const drawn = document.querySelectorAll(`${stage} [data-shape]`).length;
      if (drawn !== list.length) apart.push(`${drawn} drawn for ${list.length} given`);
      return apart;
    }, stage);

  // Two boxes and a text, drawn by dragging; the text's words written in place.
  await tool('Box');
  await drag([40, 40], [200, 140]);
  await tool('Box');
  await drag([300, 60], [420, 160]);
  await tool('Text');
  await drag([40, 220], [240, 260]);
  const writing = await page.waitForFunction(() => document.activeElement?.classList.contains('mg-sketchcanvas-words'), null, { timeout: 3000 }).then(() => true, () => false);
  await page.keyboard.type('Hello');
  await page.keyboard.press('Enter');
  await until(async () => (await shapeOf('text-1'))?.text === 'Hello');
  const drawn = (await shapes()).map((one) => `${one.id}:${one.x},${one.y},${one.w},${one.h}`).join(' ');
  said(drawn === 'box-1:40,40,160,100 box-2:300,60,120,100 text-1:40,220,200,40' && writing && (await shapeOf('text-1'))?.text === 'Hello', `two boxes and a text drawn by dragging, the text's words written in place and kept by Enter (${drawn}; "${(await shapeOf('text-1'))?.text}")`);
  const keyboardBack = await until(() => page.evaluate((stage) => document.activeElement === document.querySelector(stage), stage));
  said(keyboardBack, 'the keyboard is back on the slate once the words are kept');

  // One box carried onto the other's right edge by its box: within six pixels it lands on it, the guide said meanwhile.
  await page.mouse.move(...at(360, 110));
  await page.mouse.down();
  await page.mouse.move(...at(300, 110), { steps: 4 });
  await page.mouse.move(...at(264, 110), { steps: 4 });
  const guide = await until(() => page.evaluate((stage) => [...document.querySelectorAll(`${stage} .mg-marks-guide[data-axis="x"]`)].some((one) => Math.abs(parseFloat(one.style.left) - 200) < 0.5), stage));
  const meanwhile = await page.evaluate((stage) => document.querySelector(`${stage} [data-shape="box-2"]`).style.left, stage);
  await page.mouse.up();
  const carried = await shapeOf('box-2');
  const guidesGone = await until(async () => (await page.locator(`${stage} .mg-marks-guide`).count()) === 0);
  said(guide && meanwhile === '200px' && carried.x === 200 && carried.y === 60 && guidesGone, `a box carried to 4 px from another's right edge lands on it (${carried.x}, ${carried.y}), the guide at 200 said while it is carried (${guide}) and gone once let go`);

  // Undo and redo, by the keys and by the row's buttons.
  await page.keyboard.press('Control+z');
  const undone = await until(async () => (await shapeOf('box-2')).x === 300);
  await page.keyboard.press('Control+Shift+z');
  const redone = await until(async () => (await shapeOf('box-2')).x === 200);
  await page.click(`${view} .mg-sketchcanvas-undo`);
  const undoneByButton = await until(async () => (await shapeOf('box-2')).x === 300);
  await page.click(`${view} .mg-sketchcanvas-redo`);
  const redoneByButton = await until(async () => (await shapeOf('box-2')).x === 200);
  const redoSays = await page.locator(`${view} .mg-sketchcanvas-redo`).getAttribute('aria-label');
  said(undone && redone && undoneByButton && redoneByButton && /nothing to redo/.test(redoSays), `undo and redo by Ctrl+Z and Ctrl+Shift+Z, and by the row's buttons, the box back at 300 and again at 200; redo then says why it cannot (${redoSays})`);

  // A box resized from a handle: its bottom carried to a pixel above the other's, it lands on it.
  await page.mouse.click(...at(60, 60));
  await page.waitForSelector(`${stage} [data-marked="box-1"] [data-handle="s"]`);
  const handle = await page.locator(`${stage} [data-marked="box-1"] [data-handle="s"]`).boundingBox();
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2 + 19, { steps: 5 });
  await page.mouse.up();
  const resized = await shapeOf('box-1');
  said(resized.h === 120 && resized.y === 40 && resized.w === 160, `a box resized from its bottom handle to a pixel above the other's bottom lands on it (${resized.w} by ${resized.h})`);

  // The fill of the box chosen, by its swatch: a double press, a colour typed, Enter; one step to undo.
  await page.dblclick(`${view} .mg-sketchcanvas-fill`);
  const head = '.mg-colourpicker:not([data-presence="leaving"]) .mg-swatch-head .mg-input';
  await page.waitForSelector(head);
  await page.locator(head).fill('#ff8a3d');
  await page.keyboard.press('Enter');
  const filled = await until(async () => (await shapeOf('box-1')).fill === '#ff8a3d');
  const ground = await page.locator(`${stage} [data-shape="box-1"]`).evaluate((one) => getComputedStyle(one).backgroundColor);
  // The picker gives the keyboard back to its swatch a frame after it closes; then it is put on the slate.
  await page.waitForSelector('.mg-colourpicker', { state: 'detached', timeout: 3000 }).catch(() => {});
  await page.waitForFunction(() => document.activeElement?.classList.contains('mg-sketchcanvas-fill'), null, { timeout: 3000 }).catch(() => {});
  await page.locator(stage).focus();
  await page.keyboard.press('Control+z');
  const fillUndone = await until(async () => (await shapeOf('box-1')).fill !== '#ff8a3d' && (await shapeOf('box-1')).h === 120);
  await page.keyboard.press('Control+Shift+z');
  const fillRedone = await until(async () => (await shapeOf('box-1')).fill === '#ff8a3d');
  said(filled && ground === 'rgb(255, 138, 61)' && fillUndone && fillRedone, `the fill swatch colours the box chosen (${ground}), one step that Ctrl+Z takes back and Ctrl+Shift+Z gives again`);
  const apartByPointer = await drawnApart();
  said(apartByPointer.length === 0, `the shapes list the app is given matches what is drawn, box for box (${apartByPointer.join('; ') || 'all four'})`);

  // The keys alone: a tool by its letter, a box drawn by the arrows and Enter, from the slate's middle.
  await page.locator(stage).focus();
  await page.keyboard.press('Escape');
  await page.keyboard.press('b');
  const cursor = await page.waitForSelector(`${stage} .mg-sketchcanvas-cursor`, { timeout: 3000 }).then(() => true, () => false);
  for (let i = 0; i < 16; i += 1) await page.keyboard.press('Shift+ArrowRight');
  for (let i = 0; i < 4; i += 1) await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Enter');
  for (let i = 0; i < 10; i += 1) await page.keyboard.press('Shift+ArrowRight');
  for (let i = 0; i < 6; i += 1) await page.keyboard.press('Shift+ArrowDown');
  const drawing = await saidLine();
  await page.keyboard.press('Enter');
  const byKeys = await until(async () => (await shapeOf('box-3'))?.w === 100);
  const box3 = await shapeOf('box-3');
  said(cursor && byKeys && box3.x === 480 && box3.y === 240 && box3.h === 60 && /Drawing a box from 480, 240 to 580, 300/.test(drawing), `B, the arrows and Enter twice draw a box (${box3 && `${box3.x},${box3.y} ${box3.w} by ${box3.h}`}), said as it is drawn ("${drawing}")`);

  // A picture and a line, by the keys.
  await page.keyboard.press('p');
  for (let i = 0; i < 28; i += 1) await page.keyboard.press('Shift+ArrowLeft');
  for (let i = 0; i < 8; i += 1) await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.keyboard.press('l');
  for (let i = 0; i < 8; i += 1) await page.keyboard.press('Shift+ArrowLeft');
  for (let i = 0; i < 12; i += 1) await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Enter');
  for (let i = 0; i < 20; i += 1) await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Enter');
  await until(async () => Boolean(await shapeOf('line-1')));
  const picture = await shapeOf('picture-1');
  const line = await shapeOf('line-1');
  said(picture?.x === 40 && picture?.y === 280 && picture?.w === 160 && picture?.h === 120 && line?.x === 240 && line?.y === 320 && line?.w === 200 && line?.h === 0, `P and Enter twice put a picture of its size (${picture && `${picture.x},${picture.y} ${picture.w} by ${picture.h}`}); L, the arrows and Enter draw a line (${line && `${line.x},${line.y} to ${line.x + line.w},${line.y + line.h}`})`);

  // Tab from shape to shape, from the back; past the last, the keyboard leaves the slate.
  await page.keyboard.press('Escape');
  const order = [];
  for (let i = 0; i < 6; i += 1) {
    await page.keyboard.press('Tab');
    order.push(await page.evaluate((stage) => document.querySelector(`${stage} [data-marked]`)?.getAttribute('data-marked') ?? '', stage));
  }
  await page.keyboard.press('Tab');
  const left = await page.evaluate((stage) => document.activeElement !== document.querySelector(stage), stage);
  said(order.join() === 'box-1,box-2,text-1,box-3,picture-1,line-1' && left, `Tab goes from shape to shape from the back (${order.join(', ')}), and past the last the keyboard leaves the slate (${left})`);

  // A shape moved and resized by the keys, deleted, and put back by undo.
  await page.locator(stage).focus();
  for (let i = 0; i < 4; i += 1) await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Alt+ArrowRight');
  await page.keyboard.press('Alt+Shift+ArrowDown');
  const nudged = await shapeOf('box-3');
  await page.keyboard.press('Delete');
  const deleted = await until(async () => !(await shapeOf('box-3')));
  await page.keyboard.press('Control+z');
  const back = await until(async () => (await shapeOf('box-3'))?.x === 481);
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('Control+z');
  const whole = await until(async () => {
    const one = await shapeOf('box-3');
    return one?.x === 480 && one.w === 100 && one.h === 60;
  });
  said(nudged.x === 481 && nudged.w === 101 && nudged.h === 70 && deleted && back && whole, `→ moves the shape chosen a pixel, Alt+→ widens it, Alt+Shift+↓ makes it ten taller (${nudged.x}, ${nudged.w} by ${nudged.h}); Delete takes it away and Ctrl+Z puts it back, step by step`);
  await page.keyboard.press('g');
  const gridOn = await page.locator(stage).getAttribute('data-grid');
  const gridLook = await page.locator(stage).evaluate((one) => getComputedStyle(one).backgroundImage);
  said(gridOn === '' && /linear-gradient/.test(gridLook), 'G shows the grid on the slate');
  const apartByKeys = await drawnApart();
  said(apartByKeys.length === 0, `after the keys the shapes list still matches what is drawn (${apartByKeys.join('; ') || 'all six'})`);

  // The shot: the layout drawn, the grid shown, a box chosen with its handles.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.mouse.move(1270, 890);
  const clip = await page.locator(`${view} .mg-sketchcanvas`).boundingBox();
  await pictures.look(page, 'sketch-canvas', { clip: { x: Math.floor(clip.x) - 4, y: Math.floor(clip.y) - 4, width: Math.ceil(clip.width) + 8, height: Math.ceil(clip.height) + 8 } });
  await page.keyboard.press('g');

  // Rendered as a picture: a PNG of the slate's size, painted here, the box's fill where the box is; nothing fetched.
  page.on('request', (request) => !request.url().startsWith('data:') && fetched.push(request.url()));
  await page.click(`${view} [data-act="picture"]`);
  await page.waitForSelector(`${view} [data-said="picture"]`);
  const png = await page.evaluate(async (view) => {
    const img = document.querySelector(`${view} [data-said="picture"]`);
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const pixel = (x, y) => [...ctx.getImageData(x, y, 1, 1).data.slice(0, 3)].map((n) => n.toString(16).padStart(2, '0')).join('');
    return { kind: img.src.slice(0, 22), width: img.naturalWidth, height: img.naturalHeight, box: pixel(120, 100), ground: pixel(620, 20), line: pixel(340, 320) };
  }, view);
  said(png.kind === 'data:image/png;base64,' && png.width === 640 && png.height === 400 && png.box === 'ff8a3d' && png.ground !== 'ff8a3d' && fetched.length === 0, `the slate rendered as a PNG ${png.width} by ${png.height}, the box's fill where the box is (#${png.box}), the ground elsewhere (#${png.ground}), the line drawn (#${png.line}); nothing fetched (${fetched.join(', ') || 'none'})`);

  // A seed put in, and undone; a wrong one refused in its sentence, nothing changed.
  const before = (await shapes()).map((one) => one.id).join();
  await page.click(`${view} [data-act="seed"]`);
  const seeded = await until(async () => (await shapes()).map((one) => one.id).join() === 'head,title,picture,words,rule');
  const apartSeeded = await drawnApart();
  await page.locator(stage).focus();
  await page.keyboard.press('Control+z');
  const unseeded = await until(async () => (await shapes()).map((one) => one.id).join() === before);
  await page.click(`${view} [data-act="refused"]`);
  const refused = await page.locator(`${view} [data-said="refused"]`).textContent().catch(() => '');
  const kept = (await shapes()).map((one) => one.id).join() === before;
  said(seeded && apartSeeded.length === 0 && unseeded && refused === 'Shape 1 has no kind a sketch draws: say box, text, line or picture.' && kept, `a seed is drawn as given (${apartSeeded.join('; ') || 'box for box'}) and taken back by Ctrl+Z; a wrong one refused ("${refused}") with nothing changed`);

  // Nothing of the part eases: no transition or animation on the slate or its row.
  const eases = await page.evaluate((view) => [...document.querySelectorAll(`${view} .mg-sketchcanvas, ${view} .mg-sketchcanvas *`)].filter((one) => {
    const style = getComputedStyle(one);
    return style.transitionDuration.split(',').some((d) => parseFloat(d) > 0) || style.animationName !== 'none';
  }).map((one) => one.className.baseVal ?? one.className), view);
  said(eases.length === 0, `with reduced motion nothing in the sketch eases (${eases.join(', ') || 'none'})`);
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
  await page.close();
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('sketchcanvas'));
