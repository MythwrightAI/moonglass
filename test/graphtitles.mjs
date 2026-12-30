// Titles of up to three lines in a graph's boxes, and arrows that follow the app's own order (decision 0228), on pages
// of their own; the boxes and their words are read from the pixels.
//
//   node test/graphtitles.mjs [--shots]     it needs ./build's node_modules and no server
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { framesAsked, launch, reporter } from '../src/check/browser.mjs';
import { graphBundle, graphOpener } from './graphpage.mjs';

const file = await graphBundle();
const { said, end } = reporter();
const browser = await launch();
const errors = [];
const opening = graphOpener(browser, file, errors);

const rested = async (own, ms = 500) => {
  await own.page.waitForTimeout(ms);
  await own.frames();
};

/**
 * Each box on the canvas, found as the opaque pixels that hang together, and what is written in it: how many rows of
 * words and how near they come to the box's sides, its foot, its top, or the picture over them.
 */
const boxes = (own) =>
  own.page.evaluate(() => {
    const canvas = document.querySelector('.mg-graph-canvas');
    const { width, height } = canvas;
    const data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
    const solid = (at) => data[at * 4 + 3] === 255;
    const seen = new Uint8Array(width * height);
    const out = [];
    for (let start = 0; start < width * height; start += 1) {
      if (seen[start] || !solid(start)) continue;
      let [left, top, right, bottom] = [width, height, 0, 0];
      const stack = [start];
      seen[start] = 1;
      while (stack.length) {
        const at = stack.pop();
        const x = at % width;
        const y = (at - x) / width;
        [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
        for (const next of [x > 0 ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width]) {
          if (next >= 0 && next < width * height && !seen[next] && solid(next)) [seen[next]] = [1, stack.push(next)];
        }
      }
      if (right - left < 30 || bottom - top < 20) continue;
      const rgb = (x, y) => [0, 1, 2].map((i) => data[(y * width + x) * 4 + i]);
      const far = (a, b) => Math.max(...a.map((one, i) => Math.abs(one - b[i])));
      const ground = rgb(left + 4, bottom - 4);
      // The picture's field is yellow: the words are looked for under the last row that holds much of it.
      let pictured = top + 2;
      for (let y = top + 2; y <= bottom - 2; y += 1) {
        const [r, g, b] = rgb((left + right) >> 1, y);
        if (r - b > 60 && g - b > 40) pictured = y + 1;
      }
      // Under a picture, its own ground stands a little round the field.
      const from = pictured > top + 2 ? pictured + 9 : top + 3;
      const rows = [];
      let [first, last] = [right, left];
      for (let y = from; y <= bottom - 3; y += 1) {
        let inked = false;
        for (let x = left + 3; x <= right - 3; x += 1) {
          if (far(rgb(x, y), ground) < 40) continue;
          inked = true;
          [first, last] = [Math.min(first, x), Math.max(last, x)];
        }
        if (inked && rows.at(-1)?.[1] === y - 1) rows.at(-1)[1] = y;
        else if (inked) rows.push([y, y]);
      }
      out.push({
        left, top, width: right - left + 1, height: bottom - top + 1,
        rows: rows.length,
        clear: rows.length ? { left: first - left, right: right - last, top: rows[0][0] - (pictured > top + 2 ? pictured : top), bottom: bottom - rows.at(-1)[1] } : null,
        cut: left <= 0 || top <= 0 || right >= width - 1 || bottom >= height - 1,
      });
    }
    // In rows by their middles, since a taller box begins higher.
    const middle = (one) => one.top + one.height / 2;
    return { out: out.sort((a, b) => (Math.abs(middle(a) - middle(b)) > 40 ? middle(a) - middle(b) : a.left - b.left)),boxes: Number(document.querySelector('.mg-graph-surface').dataset.boxes ?? 0) };
  });

const field = (key) => ({ label: 'A field', steps: [{ marks: [{ kind: 'box', key, x: 500, y: 300, size: 900, height: 500, tone: 'yellow', words: 'Field' }] }] });
const LONG = 'The miller and the two apprentices raise the great water wheel onto its axle before the spring tide comes in again over the marsh';
const TITLES = ['Pump', 'The mill pond is filled twice a day', LONG, 'Antidisestablishmentarianistically-minded millwrights', 'Oak felled\nfor the wheel', 'Meal'];
const things = (more = () => ({})) => TITLES.map((label, i) => ({ id: `e${i}`, label, kind: 'event', at: { x: (i % 3) * 900, y: Math.floor(i / 3) * 700 }, ...more(i) }));

/** Whether each box found holds its words clear of its edge (and picture), and none covers another or is cut. */
const clear = (found, count) => found.boxes === count && found.out.length === count && found.out.every((one) => !one.cut && one.clear && one.clear.left >= 7 && one.clear.right >= 7 && one.clear.top >= 4 && one.clear.bottom >= 4);
const told = (found) => `${found.out.length} of ${found.boxes} boxes: ${found.out.map((one) => `${one.width}×${one.height} ${one.rows} rows ${JSON.stringify(one.clear)}${one.cut ? ' cut' : ''}`).join('; ')}`;
const each = (found, key) => found.out.map((one) => one[key]).join();

async function titles() {
  const own = await opening({ things: [things(), []], initial: { tools: false, limits: { min: 0.5, max: 0.5 } } });
  await rested(own);
  const one = await boxes(own);
  said(clear(one, 6) && each(one, 'rows') === '1,1,1,1,1,1' && each(one, 'height') === '28,28,28,28,28,28', `not said, each title is one line in a box 30 px tall (${told(one)})`);
  const stood = await own.raw();
  for (const [lines, rows, heights] of [[2, '1,2,2,2,2,1', '28,45,45,45,45,28'], [3, '1,2,3,2,2,1', '28,45,62,45,45,28'], [1, '1,1,1,1,1,1', '28,28,28,28,28,28']]) {
    await own.page.evaluate((titleLines) => window.draw({ titleLines }), lines);
    await rested(own);
    const found = await boxes(own);
    said(clear(found, 6) && each(found, 'rows') === rows && each(found, 'height') === heights && found.out.every((box) => box.width <= 200) && (await own.raw()) === stood, `changed while it stands to ${lines}: rows ${each(found, 'rows')}, heights ${each(found, 'height')}, the words clear and the view where it was (${told(found)})`);
  }
  await own.page.close();

  const second = await opening({ things: [things(() => ({ second: 'Spring, year 2' })), []], initial: { tools: false, titleLines: 3, limits: { min: 0.5, max: 0.5 } } });
  await rested(second);
  const under = await boxes(second);
  said(clear(under, 6) && each(under, 'rows') === '2,3,4,3,3,2' && each(under, 'height') === '44,61,78,61,61,44', `with a second line it stays one line under the title (${told(under)})`);
  await second.page.close();

  // Under pictures, fitted whole by the box round everything.
  for (const [width, height, tall] of [[320, 240, '268,285,302,268,268,268'], [80, 48, '76,93,110,93,93,76']]) {
    const held = await opening({ things: [things((i) => ({ picture: field(`f${i}`) })), []], initial: { tools: false, titleLines: 3, pictureSize: { width, height } } });
    await rested(held);
    await held.page.evaluate(() => window.withExtent({ x: 0, y: 0, width: 1800, height: 700 }));
    await rested(held);
    const found = await boxes(held);
    // A picture 320 px wide gives the words its room: how many lines each takes there is the pure tests' to say.
    said(clear(found, 6) && (width === 80 ? each(found, 'height') === tall : found.out.every((box) => box.width === 318 && tall.includes(String(box.height))) && found.out[2].height > 268),`with extent() and pictures of ${width} by ${height}, fitted whole: the words clear of edge and picture, no box over another (${told(found)})`);
    await held.page.close();
  }
}

// The app's order, which goes by neither the links nor the places: the first stands nearest the middle.
const PLACES = [[0, 0], [2000, 0], [-2000, 1200], [2000, -1200], [-2000, 0], [0, 1200], [2000, 1200], [-2000, -1200]];
const ORDER = ['n0', 'n4', 'n3', 'n5', 'n1', 'n7', 'n6', 'n2'];
const chain = () => [
  PLACES.map(([x, y], i) => ({ id: `n${i}`, label: `Event ${i}`, at: { x, y } })),
  // Up from the first is linked, and down from it too.
  [{ from: 'n0', to: 'up' }, { from: 'n0', to: 'n5' }, { from: 'n0', to: 'n1' }],
];

/** Whether the whole box of a thing is on the stage. */
async function whole(own, id) {
  const [point, stage, size] = [await own.at(id), await own.surface.boundingBox(), await own.size(id)];
  return point.x - size.width / 2 >= stage.x && point.x + size.width / 2 <= stage.x + stage.width && point.y - size.height / 2 >= stage.y && point.y + size.height / 2 <= stage.y + stage.height;
}
const choices = (own) => own.page.evaluate(() => window.choices.join());
const ordered = (own) =>
  own.page.evaluate((order) => {
    window.asked = [];
    window.draw({
      next: (from, key) => {
        window.asked.push(`${from} ${key}`);
        if (key === 'ArrowUp') return undefined;
        if (key === 'ArrowDown') return 'nothing-of-this-name';
        return order[order.indexOf(from) + (key === 'ArrowRight' ? 1 : -1)] ?? null;
      },
    });
  }, ORDER);
const asked = (own) => own.page.evaluate(() => window.asked.length);
const press = async (own, name, times = 1) => {
  await own.key(name, times);
  await rested(own, 600);
};

async function arrows() {
  for (const [who, motion] of [['the graph', 'on'], ['the app', 'on'], ['the graph', 'off']]) {
    const [nodes, links] = chain();
    nodes.push({ id: 'up', label: 'Above', at: { x: 0, y: -600 } });
    const own = await opening({ things: [nodes, links], initial: { tools: false, limits: { min: 1, max: 1 }, ...(who === 'the app' ? { chosen: null } : {}) } });
    await rested(own);
    await ordered(own);
    if (who === 'the app') await own.page.evaluate(() => window.draw({ onChoose: (node) => (window.choices.push(node?.id ?? null), window.draw({ chosen: node?.id ?? null })) }));
    await own.page.evaluate((value) => window.motion(value), motion);
    const name = `chosen kept by ${who}, motion ${motion}`;

    await press(own, 'ArrowRight');
    said((await choices(own)) === 'n0' && (await asked(own)) === 0, `${name}: with nothing chosen an arrow chooses the one nearest the middle and nobody is asked (${await choices(own)}, ${await asked(own)})`);
    const amiss = [];
    let hidden = 0;
    for (const id of ORDER.slice(1)) {
      if (!(await whole(own, id))) hidden += 1;
      await press(own, 'ArrowRight');
      if ((await own.chosen()) !== `Event ${id.slice(1)}` || !(await whole(own, id))) amiss.push(`${id}: ${await own.chosen()}`);
    }
    said(!amiss.length && hidden > 3 && (await choices(own)) === ORDER.join() && (await asked(own)) === 7, `${name}: → goes from the first to the last in the app's order, each chosen, told once and in sight (${hidden} were out of sight; ${amiss.join('; ')}; told ${await choices(own)})`);
    const stood = await own.raw();
    await press(own, 'ArrowRight', 2);
    said((await own.chosen()) === 'Event 2' && (await own.raw()) === stood && (await choices(own)) === ORDER.join(), `${name}: at the last, → does nothing`);

    await own.key('ArrowLeft', 5);
    await rested(own, 900);
    said((await own.chosen()) === `Event ${ORDER[2].slice(1)}` && (await whole(own, ORDER[2])) && (await framesAsked(own.page, 500)).asked === 0, `${name}: ← five times quickly ends at the third, in sight and still (${await own.chosen()}, ${await own.raw()})`);
    // At the start, and one more while the view may still be on its way.
    await own.key('ArrowLeft', 3);
    await rested(own, 900);
    said((await own.chosen()) === 'Event 0' && (await whole(own, 'n0')), `${name}: a press past the end stops no glide: the first is chosen and in sight (${await own.chosen()}, ${await own.raw()})`);

    const [before, count] = [await own.raw(), await choices(own)];
    await press(own, 'ArrowDown');
    said((await own.chosen()) === 'Event 0' && (await own.raw()) === before && (await choices(own)) === count, `${name}: one that is not there: nothing happens, also with a link that way (${await own.chosen()})`);
    await press(own, 'ArrowUp');
    said((await own.chosen()) === 'Above' && (await own.raw()) === before, `${name}: left to the links, ↑ goes along the link and moves the view as little as before (${await own.chosen()}, ${before} to ${await own.raw()})`);
    await press(own, 'ArrowDown');
    await own.page.evaluate(() => window.draw({ next: () => 'n3' }));
    await press(own, 'ArrowRight');
    said((await own.chosen()) === 'Event 3' && (await whole(own, 'n3')), `${name}: the newest function counts (${await own.chosen()})`);
    await own.page.close();
  }

  // Shift and an arrow stay along the links, with and without a press on a line; filtered away is not there.
  const [nodes, links] = chain();
  const own = await opening({ things: [nodes, links], initial: { tools: false, limits: { min: 0.2, max: 0.2 } } });
  await rested(own);
  await ordered(own);
  await own.key('ArrowRight');
  await press(own, 'Shift+ArrowRight');
  const pressed = await own.page.evaluate(() => window.pressedLinks.join());
  said(pressed === 'n0>n1' && (await asked(own)) === 0 && (await own.chosen()) === 'Event 0', `Shift and → presses the line to the linked one as before, nobody asked (${pressed})`);
  await own.page.evaluate(() => window.draw({ onPressLink: undefined }));
  await press(own, 'Shift+ArrowRight');
  said((await asked(own)) === 0 && (await own.chosen()) === 'Event 1', `where lines are not pressed, Shift and → goes along the links as before (${await own.chosen()})`);
  await own.page.evaluate(() => window.draw({ words: 'Event 1' }));
  await rested(own);
  await press(own, 'ArrowLeft');
  said((await asked(own)) === 1 && (await own.chosen()) === 'Event 1', `one filtered away is not gone to (${await own.chosen()}, asked ${await asked(own)})`);
  await own.page.close();

  // In part: the next thing is not there yet, so the app goes there itself and says none.
  const part = await opening({ things: [chain()[0].slice(0, 2), []], initial: { tools: false, chosen: null, limits: { min: 1, max: 1 } } });
  await rested(part);
  await part.page.evaluate(() => {
    window.draw({
      onView: (view) => (window.seen = view),
      chosen: 'n0',
      next: () => {
        window.change((nodes, links) => [[...nodes, { id: 'far', label: 'Far', at: { x: 9000, y: 5000 } }], links]);
        window.draw({ chosen: 'far' });
        window.seen.show({ x: 8500, y: 4700, width: 1000, height: 600 });
        return null;
      },
    });
    window.motion('on');
  });
  await rested(part);
  await press(part, 'ArrowRight');
  said((await part.chosen()) === 'Far' && (await whole(part, 'far')), `in a graph handed over in part, the app chooses and shows what is not there yet and answers null: the view gets there (${await part.chosen()}, ${await part.raw()})`);

  // The chosen thing not handed over, as at a second quick press or once the view is elsewhere: the app is asked too.
  const away = async (answer) => {
    await part.page.evaluate((answer) => {
      window.asked = [];
      window.choices = [];
      window.draw({
        chosen: 'away',
        next: (from, key) => (window.asked.push(`${from} ${key}`), answer === 'links' ? undefined : answer),
        onChoose: (node) => (window.choices.push(node?.id ?? null), window.draw({ chosen: node?.id ?? null })),
      });
    }, answer);
    await rested(part);
    await press(part, 'ArrowRight');
    return `${await part.page.evaluate(() => window.asked.join())}: ${await choices(part)}`;
  };
  const [left, none, one] = [await away('links'), await away(null), await away('n1')];
  said(left === 'away ArrowRight: far' && none === 'away ArrowRight: ' && one === 'away ArrowRight: n1' && (await whole(part, 'n1')), `with the chosen thing not handed over the app is asked from it all the same: what it names is chosen and in sight, none does nothing, and left to the links the one nearest the middle is chosen (${left}; ${none}; ${one})`);
  await part.page.close();

  const deep = await opening({ things: chain(), initial: { tools: false, chosen: null } });
  await deep.page.evaluate(() => window.draw({ dims: 3, deep: window.deepPainter, onChoose: (node) => window.draw({ chosen: node?.id ?? null }) }));
  await deep.page.waitForFunction(() => window.deepHandle?.seen('n2'));
  await deep.page.evaluate(() => window.draw({ chosen: 'n0' }));
  await ordered(deep);
  await rested(deep);
  await press(deep, 'ArrowRight');
  said((await deep.surface.getAttribute('aria-label')).includes('Event 4'), `in three dimensions → goes by the app's order too (${await deep.surface.getAttribute('aria-label')})`);
  await deep.page.close();
}

/** For the card: one graph with long titles, one line and three. */
async function pair() {
  const names = [LONG, 'The mill pond is dug out behind the sea wall', 'First meal', 'The sluice gate is hung and holds back its first tide', 'Oak felled', 'The runner stone arrives by barge from the quarry up the river'];
  const scene = names.map((label, i) => ({ id: `s${i}`, label, kind: 'event', second: `Spring, year ${i + 1}`, at: { x: (i % 3) * 260, y: Math.floor(i / 3) * 140 } }));
  const links = [0, 1, 3, 4].map((i) => ({ from: `s${i}`, to: `s${i + 1}`, arrow: true }));
  await mkdir('test/out', { recursive: true });
  for (const titleLines of [1, 3]) {
    const own = await opening({ width: 800, height: 320, things: [scene, links], initial: { tools: false, titleLines, limits: { min: 1, max: 1 } } });
    await rested(own);
    await own.surface.screenshot({ path: `test/out/graph-titles-${titleLines}.png` });
    await own.page.close();
  }
}

try {
  await titles();
  await arrows();
  if (process.argv.includes('--shots')) await pair();
  assert.deepEqual(errors, []);
  said(true, 'no page errors');
} finally {
  await browser.close();
}
process.exit(end('graphtitles'));
