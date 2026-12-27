// FrameCanvas (decision 0068, moonglass-12), on the demo's Boards: only the frames in sight drawn; a press choosing a
// frame with its handles, a field in a frame keeping its press; a drag carrying a frame onto another's edge with the
// guide shown, and kept once the app answers; one put left of the board's edge refused in the app's sentence and gone
// back; a resize from a handle; a locked frame not moved; the arrows, Shift, Tab and Esc; 0 showing the whole board;
// Shift adding to what is chosen and F framing it; the rulers; the shot `frame-canvas`. It waits for what it names
// (decision 0050): the board says on its root how many changes still wait for the app's answer (`data-waiting`), and a
// drag is over once the stage no longer says it drags. It presses only points it has found land on the board.
//
//   node test/framecanvas.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('framecanvas', said);
const browser = await launch();
const VIEW = '[data-view="boards"]';
const BOARD = `${VIEW} .mg-framecanvas`;
const STAGE = `${BOARD} .mg-framecanvas-stage`;
const FRAME = (id) => `${BOARD} [data-frame="${id}"]`;

/** A frame's box on the board, as the part places it: its left, top, width and height in the board's pixels. */
const boxOf = (page, id) =>
  page.locator(FRAME(id)).evaluate((one) => ({ x: parseFloat(one.style.left), y: parseFloat(one.style.top), w: parseFloat(one.style.width), h: parseFloat(one.style.height) }));
const chosenOnes = (page) => page.evaluate((board) => [...document.querySelectorAll(`${board} .mg-framecanvas-frame.is-chosen`)].map((one) => one.dataset.frame), BOARD);

/** Until no drag is under way and every change told the app stands where the app has it. */
const settled = (page) =>
  page.waitForFunction(
    ([board, stage]) => document.querySelector(board)?.dataset.waiting === '0' && !document.querySelector(stage)?.classList.contains('mg-dragging'),
    [BOARD, STAGE],
    { timeout: 10_000 },
  );
/** Until a frame stands at `want` (any of x, y, w, h), and nothing waits for an answer. */
const standsAt = (page, id, want) =>
  page.waitForFunction(
    ([board, frame, want]) => {
      const one = document.querySelector(frame);
      if (!one || document.querySelector(board)?.dataset.waiting !== '0') return false;
      const now = { x: parseFloat(one.style.left), y: parseFloat(one.style.top), w: parseFloat(one.style.width), h: parseFloat(one.style.height) };
      return Object.entries(want).every(([key, value]) => now[key] === value);
    },
    [BOARD, FRAME(id), want],
    { timeout: 10_000 },
  );

/**
 * Whether a point of the screen lands on the board: on the stage itself or on what it holds, and nothing of the page
 * over it. Thrown where it does not, so that a panel standing over the board ends the check here by name and not later
 * by what did not happen.
 */
const onBoard = async (page, point, what) => {
  const lands = await page.evaluate(([stage, x, y]) => !!document.elementFromPoint(x, y)?.closest(stage), [STAGE, point.x, point.y]);
  // Stopped here: pressed, the point would land on what is over the board, and the next wait would only time out.
  if (!lands) throw new Error(`${what} at (${Math.round(point.x)}, ${Math.round(point.y)}) is on the board, nothing over it`);
  return point;
};
/** A point inside a frame's face, `fx` and `fy` of the way across it, on the screen, checked to land on the board. */
const inside = async (page, id, fx = 0.5, fy = 0.85) => {
  const box = await page.locator(FRAME(id)).boundingBox();
  return onBoard(page, { x: box.x + box.width * fx, y: box.y + box.height * fy }, `the frame ${id}`);
};
/** A drag from a point by `dx`, `dy` screen pixels in steps, read out between the last step and the release by `during`. */
const drag = async (page, from, dx, dy, during) => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let step = 1; step <= 8; step += 1) await page.mouse.move(from.x + (dx * step) / 8, from.y + (dy * step) / 8);
  const seen = during ? await during() : null;
  await page.mouse.up();
  return seen;
};
const press = async (page, point) => page.mouse.click(point.x, point.y);

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => window.moonglassDemo.app.openView('boards'));
  await page.waitForSelector(FRAME('brand'));
  await viewOpened(page, { letGo: true });

  // Only what is in sight; the rulers.
  const drawn = await page.locator(`${BOARD} .mg-framecanvas-frame`).count();
  said(drawn === 4, `only the frames in sight are drawn, the four pages of 204 (${drawn})`);
  const numbers = await page.locator(`${BOARD} .mg-framecanvas-ruler.is-x .mg-framecanvas-number`).allInnerTexts();
  said(numbers.includes('0') && numbers.includes('100') && (await page.locator(`${BOARD} .mg-framecanvas-ruler.is-y .mg-framecanvas-number`).count()) >= 4, `the rulers say where the view stands (${numbers.slice(0, 6).join(' ')})`);

  // A press chooses; a field in a frame keeps its press.
  await press(page, await inside(page, 'product', 0.5, 0.3));
  await page.waitForSelector(`${FRAME('product')}.is-chosen`);
  said((await chosenOnes(page)).join() === 'product' && (await page.locator(`${BOARD} .mg-marks-handle`).count()) === 8 && (await page.locator(`${VIEW} .demo-boards-chosen`).innerText()) === '1 chosen', 'a press chooses a frame, with its eight handles, and the app is told');
  const field = page.locator(`${FRAME('signup')} input[name="email"]`);
  await field.click();
  await page.keyboard.type('ada@example.com');
  await page.keyboard.press('Tab');
  said(await page.locator(FRAME('signup') + ' input[name=password]').evaluate(one => one === document.activeElement), 'Tab inside a page reaches the next field');
  said((await field.inputValue()) === 'ada@example.com' && (await chosenOnes(page)).join() === 'product', 'a field in a frame keeps its press and its keys, and the frame is not chosen');

  // A drag onto another's edge: the guide while it moves, kept once the app answers. Product's left (360) carried 37
  // to the left is 3 from Sign up's right (320), and lands on it.
  const product = await boxOf(page, 'product');
  const guides = await drag(page, await inside(page, 'product', 0.5, 0.3), -37, 0, () => page.waitForSelector(`${BOARD} .mg-marks-guide[data-axis="x"]`, { timeout: 5000 }).then(() => page.locator(`${BOARD} .mg-marks-guide`).count(), () => 0));
  await standsAt(page, 'product', { x: 320, y: product.y });
  said(guides >= 1, `a frame carried 37 px brings its left edge onto Sign up's right, with the guide shown (${guides} guides), and stays once the app answers`);

  // Refused: put left of the board's edge, it goes back and the sentence is said in the error ink.
  const status = page.locator(`${BOARD} .mg-framecanvas-said`);
  const beforeDrag = await status.textContent();
  const empty = await boxOf(page, 'empty');
  await drag(page, await inside(page, 'empty', 0.5, 0.5), -560, 0, async () => {
    said(await status.textContent() === beforeDrag, 'dragging another page leaves the live status alone');
  });
  await page.waitForSelector(`${BOARD} .mg-framecanvas-said .is-refused`);
  await standsAt(page, 'empty', { x: empty.x, y: empty.y });
  const sentence = await page.locator(`${BOARD} .mg-framecanvas-said .is-refused`).innerText();
  said(/cannot stand left of the board's edge/.test(sentence), `a frame put left of the edge is refused in the app's sentence and goes back (${sentence})`);
  const inks = await page.locator(`${BOARD} .mg-framecanvas-said .is-refused`).evaluate((one) => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--mg-error)';
    one.parentElement.append(probe);
    const want = getComputedStyle(probe).color;
    probe.remove();
    return { said: getComputedStyle(one).color, want };
  });
  said(inks.said === inks.want, `the refusal is said in the error ink (${inks.said})`);

  // A resize from the right handle of the one chosen.
  await press(page, await inside(page, 'product', 0.5, 0.3));
  await page.waitForSelector(`${FRAME('product')}.is-chosen`);
  const sized = await boxOf(page, 'product');
  const handle = await page.locator(`${BOARD} .mg-marks-handle[data-handle="e"]`).boundingBox();
  await drag(page, await onBoard(page, { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 }, 'the right handle'), 40, 0);
  await standsAt(page, 'product', { x: sized.x, w: sized.w + 40 });
  said(true, `the right handle resizes the frame chosen by 40 px (${sized.w} to ${sized.w + 40}), its left edge kept`);

  // A locked frame is chosen, but neither moved nor given handles.
  const brand = await boxOf(page, 'brand');
  await drag(page, await inside(page, 'brand', 0.5, 0.5), 80, 60);
  await settled(page);
  await page.waitForSelector(`${FRAME('brand')}.is-chosen`);
  const still = await boxOf(page, 'brand');
  said(still.x === brand.x && still.y === brand.y && (await page.locator(`${BOARD} .mg-marks-handle`).count()) === 0, 'a locked frame is chosen but neither moved nor given handles');

  // The keys: a pixel, ten with Shift; Tab leaves the board; Esc lets the choice go.
  await press(page, await inside(page, 'empty', 0.5, 0.5));
  await page.waitForSelector(`${FRAME('empty')}.is-chosen`);
  const before = await boxOf(page, 'empty');
  await page.keyboard.press('ArrowRight');
  await standsAt(page, 'empty', { x: before.x + 1 });
  await page.keyboard.press('Shift+ArrowDown');
  await standsAt(page, 'empty', { x: before.x + 1, y: before.y + 10 });
  said(true, 'the arrows move what is chosen a pixel, Shift ten');
  // Pressed faster than the app answers (the demo takes 120 ms): each goes on from where the frame is seen, and one
  // moved back where it began is told too, so it ends there and not where the first press put it.
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight']) await page.keyboard.press(key);
  await standsAt(page, 'empty', { x: before.x + 4, y: before.y + 10 });
  for (const key of ['ArrowRight', 'ArrowLeft']) await page.keyboard.press(key);
  await standsAt(page, 'empty', { x: before.x + 4, y: before.y + 10 });
  said(true, 'pressed faster than the app answers, a frame goes on from where it is seen and ends where it was put');
  await page.keyboard.press('Tab');
  said(await page.locator(STAGE).evaluate(stage => !stage.contains(document.activeElement)) && (await chosenOnes(page)).join() === 'empty', 'Tab leaves the board in one press and keeps the choice');
  await page.locator(STAGE).focus();
  await page.keyboard.press('Escape');
  await page.waitForFunction((board) => !document.querySelector(`${board} .mg-framecanvas-frame.is-chosen`), BOARD);
  said(true, 'Esc lets the choice go');

  // The whole board, and back to the pages: the four chosen, Shift adding each, framed by F, let go by Esc and Sign up
  // chosen alone by a press, so that the shot is the four pages whole with Sign up chosen (F on Sign up alone centres it, and the
  // room cuts the others).
  await page.locator(STAGE).focus();
  await page.keyboard.press('0');
  await page.waitForFunction((board) => document.querySelectorAll(`${board} .mg-framecanvas-frame`).length === 204, BOARD);
  said(true, '0 shows the whole board, all 204 frames in sight');
  await press(page, await inside(page, 'signup', 0.5, 0.15));
  await page.waitForSelector(`${FRAME('signup')}.is-chosen`);
  await page.keyboard.down('Shift');
  for (const id of ['product', 'empty', 'brand']) {
    await press(page, await inside(page, id, 0.5, 0.3));
    await page.waitForSelector(`${FRAME(id)}.is-chosen`);
  }
  await page.keyboard.up('Shift');
  const four = await chosenOnes(page);
  said(four.length === 4, `Shift adds a frame to what is chosen with each press (${four.join()})`);
  await page.keyboard.press('f');
  await page.waitForFunction((board) => document.querySelectorAll(`${board} .mg-framecanvas-frame`).length < 20, BOARD);
  const whole = await page.evaluate(
    ([stage, ids]) => {
      const room = document.querySelector(stage).getBoundingClientRect();
      return ids.every((id) => {
        const box = document.querySelector(`${stage} [data-frame="${id}"]`)?.getBoundingClientRect();
        return box && box.left >= room.left && box.top >= room.top && box.right <= room.right && box.bottom <= room.bottom;
      });
    },
    [STAGE, ['signup', 'product', 'empty', 'brand']],
  );
  said(whole, 'F frames what is chosen, the four pages whole in the room');
  // A press on one of several chosen keeps them all, to be carried together: Esc lets them go first.
  await page.keyboard.press('Escape');
  await page.waitForFunction((board) => !document.querySelector(`${board} .mg-framecanvas-frame.is-chosen`), BOARD);
  await press(page, await inside(page, 'signup', 0.5, 0.15));
  await page.waitForFunction((board) => [...document.querySelectorAll(`${board} .mg-framecanvas-frame.is-chosen`)].map((one) => one.dataset.frame).join() === 'signup', BOARD);
  await page.mouse.move(4, 896);
  await viewOpened(page);
  await pictures.look(page, 'frame-canvas', { clip: await page.locator(`${VIEW} .demo-boards`).boundingBox(), mask: [`${VIEW} .demo-boards-zoom`] });

  await page.keyboard.press('Enter');
  said(await field.evaluate((one) => one === document.activeElement), 'Enter goes into the chosen page at its first field');
  await page.keyboard.press('Escape');
  said(await page.locator(STAGE).evaluate((one) => one === document.activeElement) && (await chosenOnes(page)).join() === 'signup', 'Esc returns from a field to the board with the page chosen');
  await page.keyboard.press('Escape');
  await page.keyboard.press('?');
  const sheet = page.locator('.mg-sheet');
  await sheet.waitFor();
  for (const [words, key] of [['nearest the centre', 'Enter'], ['Leave the board', 'Tab'], ['Choose the next page', 'Shift+PgDn'], ['Choose the previous page', 'Shift+PgUp'], ['Return to the board', 'Esc'], ['Nudge the selection or pan right', 'Right']]) {
    // Each kbd is now one cap. Read whole shortcuts, including the plus signs.
    const keys = await sheet.locator('.mg-sheet-row').filter({ hasText: words }).locator('.mg-keycaps').allTextContents();
    said(keys.includes(key), `? lists ${key} for ${words} (${keys.join()})`);
  }
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'hidden' });

  // Isolate the board in the native tab order, with a stop on either side, then at each end.
  const surface = page.locator(STAGE);
  await surface.evaluate((stage) => {
    const board = stage.parentElement;
    for (let node = board; node !== document.body; node = node.parentElement) {
      for (const sibling of node.parentElement.children) if (sibling !== node && !sibling.inert) {
        sibling.dataset.boardTest = '';
        sibling.inert = true;
      }
    }
    for (const id of ['before', 'after']) {
      const button = document.createElement('button');
      button.id = id;
      button.textContent = id;
      board[id](button);
    }
  });
  const focused = (selector) => page.evaluate((selector) => document.activeElement.matches(selector), selector);
  await page.locator('#before').focus();
  await page.keyboard.press('Tab');
  said(await focused(STAGE), 'Tab reaches the board from before it');
  await page.keyboard.press('Tab');
  said(await focused('#after'), 'Tab skips all the page fields');
  await page.keyboard.press('Shift+Tab');
  said(await focused(STAGE), 'Shift+Tab from after the board reaches the board itself');
  await surface.focus();
  await page.keyboard.press('Shift+Tab');
  said(await focused('#before'), 'Shift+Tab leaves the board backwards');
  await page.locator('#before').evaluate(one => one.hidden = true);
  await surface.focus();
  await page.keyboard.press('Shift+Tab');
  said(await page.evaluate(() => !document.hasFocus()), 'Shift+Tab from a first board leaves the document');
  await page.locator('#before').evaluate(one => one.hidden = false);
  await page.locator('#after').evaluate(one => one.hidden = true);
  await surface.focus();
  await page.keyboard.press('Tab');
  said(await page.evaluate(() => !document.hasFocus()), 'Tab from a last board leaves the document');

  const help = () => surface.evaluate(one => document.getElementById(one.getAttribute('aria-describedby'))?.textContent ?? '');
  const description = await help();
  said(['Shift+PgDn', 'Shift+PgUp', 'Enter', 'Esc', 'Tab'].every(key => description.includes(key)), 'the board describes its keys in one sentence');
  await page.evaluate(() => window.moonglassDemo.app.setOwnKeys([
    { context: 'frame-board', keys: 'shift+pagedown', command: null },
    { context: 'frame-board', keys: 'alt+9', command: 'board.next' },
  ]));
  said((await help()).includes('Alt+9') && !(await help()).includes('PgDn'), 'the description follows a changed key');
  await surface.focus();
  await page.keyboard.press('Alt+9');
  const live = page.locator(`${BOARD} [role=status], ${BOARD} [aria-live=polite]`);
  said(await live.count() === 1 && await live.textContent() === 'Sign up, 1 of 204', 'one polite status gives the name and position');
  await page.evaluate(() => window.moonglassDemo.app.setOwnKeys([]));
  const step = async (key, id) => {
    await page.keyboard.press('Shift+Page' + key);
    return (await chosenOnes(page)).join() === id && await focused(STAGE);
  };
  const wraps = await step('Up', 'far-200') && await step('Down', 'signup');
  said(wraps, 'previous and next wrap at both ends');
  if (wraps) {
    for (const id of ['product', 'empty', 'brand', ...Array.from({length: 200}, (_, i) => 'far-' + (i + 1))]) {
      if (!await step('Down', id) || !await page.locator(FRAME(id)).evaluate(one => {
        const box = one.getBoundingClientRect(), room = one.closest('[data-frame-board]').getBoundingClientRect();
        return box.left >= room.left && box.top >= room.top && box.right <= room.right && box.bottom <= room.bottom;
      })) throw new Error('Expected only ' + id + ' chosen and in sight');
    }
    said(true, 'the next page key reaches all 200 distant pages in order');
    await page.keyboard.press('Enter');
    said(await focused(FRAME('far-200')), 'a page without fields takes focus itself');
  }
  await page.evaluate(() => {
    for (const sibling of document.querySelectorAll('[data-board-test]')) {
      sibling.inert = false;
      delete sibling.dataset.boardTest;
    }
    document.querySelector('#before').remove();
    document.querySelector('#after').remove();
  });
  await page.evaluate(() => window.moonglassDemo.app.openView('design'));
  const design = page.locator('.demo-design');
  const stage = design.locator('.mg-framecanvas-stage');
  await stage.waitFor();
  await viewOpened(page);
  await stage.focus();
  await page.keyboard.press('Enter');
  const chosen = design.locator('.mg-framecanvas-frame.is-chosen');
  const id = await chosen.getAttribute('data-frame');
  const layer = design.locator('.mg-layer[aria-pressed="true"]');
  const title = design.locator('.mg-inspector-title');
  said(await layer.getAttribute('data-layer') === id && await title.textContent() === await chosen.getAttribute('aria-label'), 'Design follows the page chosen by Enter in Layers and the inspector');
  const other = id === 'card' ? 'row' : 'card';
  await design.locator(`.mg-layer[data-layer="${other}"]`).click();
  said(await chosen.getAttribute('data-frame') === other && await title.textContent() === await chosen.getAttribute('aria-label'), 'a page chosen in Layers is chosen on the board and in the inspector');

  // A board in a box with no width, no height, and neither, then in a real one again (moonglass-381). Its own board, so
  // that the box is the check's; its draws counted as Preact finishes each.
  await page.evaluate(() => {
    const { preact, jsx, kit } = window.moonglassParts;
    const host = document.body.appendChild(document.createElement('div'));
    host.id = 'boxed';
    host.style.cssText = 'position:fixed;left:0;top:0;width:900px;height:600px;z-index:99999';
    const diffed = preact.options.diffed;
    window.boardDraws = 0;
    preact.options.diffed = (node) => {
      if (node.type === kit.FrameCanvas) window.boardDraws++;
      diffed?.(node);
    };
    const frames = [0, 1, 2].map((i) => ({ id: 'f' + i, title: 'Frame ' + i, box: { x: i * 220, y: 0, width: 200, height: 120 } }));
    preact.render(jsx.jsx(kit.FrameCanvas, { app: window.moonglassDemo.app, label: 'Boxed', frames, chosen: [], onChoose: () => {}, onChange: () => {}, face: (frame) => jsx.jsx('p', { children: frame.title }) }), host);
  });
  const boxed = async (width, height) => {
    const from = await page.evaluate(([width, height]) => {
      const host = document.querySelector('#boxed');
      host.style.width = `${width}px`;
      host.style.height = `${height}px`;
      return window.boardDraws;
    }, [width, height]);
    const frames = (n) => page.evaluate(async (n) => { while (n--) await new Promise(requestAnimationFrame); return window.boardDraws; }, n);
    const drawn = (await frames(20)) - from;
    const after = (await frames(20)) - from - drawn;
    return { drawn, after, shown: await page.locator('#boxed .mg-framecanvas-frame').count() };
  };
  for (const [width, height] of [[0, 0], [0, 600], [374, 0]]) {
    const at = await boxed(width, height);
    said(at.after === 0 && at.drawn < 8, `a board ${width} x ${height} rests: ${at.drawn} draws, ${at.after} after`);
    const back = await boxed(900, 600);
    said(back.after === 0 && back.drawn < 8 && back.shown === 3, `given 900 x 600 again it shows its ${back.shown} frames: ${back.drawn} draws, ${back.after} after`);
  }
  await page.evaluate(() => {
    window.moonglassParts.preact.render(null, document.querySelector('#boxed'));
    document.querySelector('#boxed').remove();
  });

  said((await unreachable(page)).length === 0,'every command has a key or is palette-only');
  said(errors.length === 0, `no errors on the page${errors.length ? `: ${errors.join('; ')}` : ''}`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('framecanvas'));
