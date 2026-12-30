// A box in a graph beside its place, with a dot left there and a stem between, and a picture size for some things
// (decision 0230), on pages of their own, read from the pixels.
//
//   node test/graphbeside.mjs [--shots]     it needs ./build's node_modules and no server
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { framesAsked, launch, reporter } from '../src/check/browser.mjs';
import { graphBundle, graphOpener } from './graphpage.mjs';
import { field, fields } from './graphpictures.mjs';

const file = await graphBundle();
const { said, end } = reporter();
const browser = await launch();
const errors = [];
const opening = graphOpener(browser, file, errors);

const KIND = [224, 33, 138];
const rested = async (own, ms = 450) => {
  await own.page.waitForTimeout(ms);
  await own.frames();
};
const thing = (id, x, y, beside, more = {}) => ({ id, label: id, kind: 'k', at: { x, y }, ...(beside ? { beside: { x: beside[0], y: beside[1] } } : {}), ...more });

/** A graph of these, one colour for every kind so that its dots are found. */
async function graph(things, links = [], { initial = {}, ...more } = {}) {
  const own = await opening({ ...more, things: [things, links], initial: { tools: false, ...initial } });
  // A new colour alone draws no frame: the source says it changed.
  await own.page.evaluate(() => (window.draw({ colourOf: () => '#e0218a', onView: (view) => (window.seen = view) }), window.change((nodes, links) => [nodes, links])));
  await rested(own);
  return own;
}
const held = (scale) => ({ limits: { min: scale, max: scale } });

/** The boxes (by their ground) and the dots (by their kind's colour) on the canvas, in the page's CSS pixels. */
const measured = (own) =>
  own.page.evaluate((kind) => {
    const canvas = document.querySelector('.mg-graph-canvas');
    const { width, height } = canvas;
    const at = canvas.getBoundingClientRect();
    const ratio = width / at.width;
    const data = canvas.getContext('2d').getImageData(0, 0, width, height).data;
    const g = document.createElement('canvas').getContext('2d');
    g.fillStyle = getComputedStyle(document.querySelector('.mg-graph-surface')).getPropertyValue('--mg-bg').trim();
    g.fillRect(0, 0, 1, 1);
    const ground = [...g.getImageData(0, 0, 1, 1).data];
    const parts = (colour) => {
      const is = (i) => data[i * 4 + 3] === 255 && colour.slice(0, 3).every((one, c) => Math.abs(data[i * 4 + c] - one) <= 2);
      const seen = new Uint8Array(width * height);
      const out = [];
      for (let start = 0; start < width * height; start += 1) {
        if (seen[start] || !is(start)) continue;
        let [left, top, right, bottom] = [width, height, 0, 0];
        const stack = [start];
        seen[start] = 1;
        while (stack.length) {
          const i = stack.pop();
          const x = i % width;
          const y = (i - x) / width;
          [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
          for (const next of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
            if (next >= 0 && next < width * height && !seen[next] && is(next)) [seen[next]] = [1, stack.push(next)];
          }
        }
        out.push({ left: at.left + left / ratio, top: at.top + top / ratio, width: (right - left + 1) / ratio, height: (bottom - top + 1) / ratio });
      }
      return out.map((one) => ({ ...one, x: one.left + one.width / 2, y: one.top + one.height / 2 }));
    };
    const boxes = parts(ground).filter((one) => one.width > 20 && one.height > 12);
    const within = (dot) => boxes.some((box) => dot.x > box.left && dot.x < box.left + box.width && dot.y > box.top && dot.y < box.top + box.height);
    return { boxes: boxes.sort((a, b) => a.x - b.x), dots: parts(kind).filter((one) => one.width >= 3 && !within(one)).sort((a, b) => a.x - b.x) };
  }, KIND);

/** The canvas's pixel at a point of the page. */
const pixel = (own, point) =>
  own.page.evaluate(({ x, y }) => {
    const canvas = document.querySelector('.mg-graph-canvas');
    const at = canvas.getBoundingClientRect();
    const ratio = canvas.width / at.width;
    return [...canvas.getContext('2d').getImageData(Math.floor((x - at.left) * ratio), Math.floor((y - at.top) * ratio), 1, 1).data];
  }, point);
/** A look's ink as the canvas takes it. */
const ink = (own, name) =>
  own.page.evaluate((name) => {
    const g = document.createElement('canvas').getContext('2d');
    g.fillStyle = getComputedStyle(document.querySelector('.mg-graph-surface')).getPropertyValue(name).trim();
    g.fillRect(0, 0, 1, 1);
    return [...g.getImageData(0, 0, 1, 1).data];
  }, name);
const like = (a, b, near = 6) => b.slice(0, 3).every((one, i) => Math.abs(a[i] - one) <= near);
const off = (point, x, y) => ({ x: point.x + x, y: point.y + y });
const about = (a, b, near = 1.5) => Math.abs(a - b) <= near;

/** Whether the dot and the box of each thing are whole on the stage, by its place, its offset and its box's size. */
async function wholeAll(own, ids) {
  const stage = await own.surface.boundingBox();
  const cut = [];
  for (const id of ids) {
    const one = (await own.page.evaluate(() => window.things())).find((each) => each.id === id);
    const place = await own.at(id);
    const size = await own.size(id);
    const tall = size.height + (one.picture ? (one.picture.size?.height ?? 96) : 0);
    const wide = Math.max(size.width, one.picture ? (one.picture.size?.width ?? 160) : 0);
    const middle = off(place, one.beside?.x ?? 0, one.beside?.y ?? 0);
    const inside = (x, y, w, h) => x - w / 2 >= stage.x - 1 && x + w / 2 <= stage.x + stage.width + 1 && y - h / 2 >= stage.y - 1 && y + h / 2 <= stage.y + stage.height + 1;
    if (!inside(middle.x, middle.y, wide, tall) || !inside(place.x, place.y, 7, 7)) cut.push(`${id} ${Math.round(middle.x)},${Math.round(middle.y)}`);
  }
  return cut;
}

async function distances() {
  const things = [thing('Alder', -100, 0, [0, -120]), thing('Birches', 100, 0, [70, 130])];
  for (const scale of [0.5, 1, 2]) {
    const own = await graph(things, [], { initial: held(scale) });
    const { boxes, dots } = await measured(own);
    const seen = dots.length === 2 && boxes.length === 2 ? boxes.map((box, i) => [box.x - dots[i].x, box.y - dots[i].y]) : [];
    said(seen.length === 2 && about(seen[0][0], 0) && about(seen[0][1], -120) && about(seen[1][0], 70) && about(seen[1][1], 130), `at a scale of ${scale} each box stands as far from its dot as said (${JSON.stringify(seen)}; ${boxes.length} boxes, ${dots.length} dots)`);
    await own.page.close();
  }
  const own = await graph([thing('Alder', -200, -40, [0, -100]), thing('Birches', 200, 40, [60, 90])], [], { initial: { zoom: 'across', limits: { min: 0.5, max: 2 } } });
  const before = await own.view();
  await own.key('-', 3);
  await rested(own);
  const after = await own.view();
  const { boxes, dots } = await measured(own);
  const seen = dots.length === 2 && boxes.length === 2 ? boxes.map((box, i) => [box.x - dots[i].x, box.y - dots[i].y]) : [];
  said(after.scale < before.scale && after.down === before.down && seen.length === 2 && about(seen[0][1], -100) && about(seen[1][0], 60) && about(seen[1][1], 90), `zoomed across alone the offsets stay (${before.scale} to ${after.scale}: ${JSON.stringify(seen)})`);
  await own.page.close();
}

async function colours() {
  const things = [thing('Alder', -300, 100, [0, -120]), thing('Birches', 0, 100, [0, -120]), thing('Cedar', 300, 100, [0, -120])];
  const own = await graph(things, [{ from: 'Alder', to: 'Birches' }], { initial: held(1) });
  const [line, text, dim] = [await ink(own, '--mg-line-strong'), await ink(own, '--mg-text'), await ink(own, '--mg-dim')];
  const stem = async (id) => pixel(own, off(await own.at(id), 0, -40));
  const dot = async (id) => pixel(own, await own.at(id));
  const [a, c] = [await stem('Alder'), await dot('Cedar')];
  // The look's line colour is itself see-through: the stem is as strong as it.
  said(about(a[3], line[3], 4) && like(a, line) && like(c, KIND) && c[3] === 255, `the stem is in the colour of the box’s edge and the dot in its kind’s (${a} against ${line}; ${c})`);

  await own.press(await own.at('Alder'));
  await own.page.mouse.move(2, 2);
  await rested(own);
  // The ring stands 3 px round the dot, whose radius is 5.
  const ring = await pixel(own, off(await own.at('Alder'), -8, 0));
  const [chosen, linked, quiet, quietDot] = [await stem('Alder'), await stem('Birches'), await stem('Cedar'), await dot('Cedar')];
  said((await own.chosen()) === 'Alder' && like(chosen, text) && ring[3] > 120 && like(ring, text, 30), `chosen by its dot: the stem in the ink, the dot with its ring (${chosen}; ring ${ring})`);
  said(like(linked, line) && about(linked[3], line[3], 4) && about(quiet[3], line[3] * 0.35, 6) && about(quietDot[3], 255 * 0.35, 6) && like(quietDot, KIND, 10), `a linked one stays lit, another goes quiet, dot and stem alike (${linked[3]}, ${quiet[3]}, ${quietDot[3]})`);

  await own.key('Escape');
  for (const [name, at] of [['dot', [0, 0]], ['box', [20, -120]]]) {
    await own.page.mouse.move(2, 2);
    const point = off(await own.at('Cedar'), ...at);
    await own.page.mouse.move(point.x, point.y);
    await rested(own, 100);
    said(like(await stem('Cedar'), dim) && (await stem('Alder'))[3] < line[3] * 0.6, `pointing at the ${name} lights the thing and quiets the rest (${await stem('Cedar')} against ${dim})`);
  }
  await own.page.mouse.move(2, 2);

  for (const [name, at, expected] of [['dot', [0, 0], 'Cedar'], ['box', [20, -120], 'Cedar'], ['stem', [0, -50], null]]) {
    await own.key('Escape');
    await own.press(off(await own.at('Cedar'), ...at));
    said((await own.chosen()) === expected, `a press on the ${name} chooses ${expected ?? 'nothing'} (${await own.chosen()})`);
  }
  await own.page.close();
}

async function lines() {
  const things = [thing('Alder', -250, 100, [0, -150]), thing('Birches', 250, 100, [0, -150])];
  const own = await graph(things, [{ from: 'Alder', to: 'Birches', arrow: true }], { initial: held(1) });
  const [a, b] = [await own.at('Alder'), await own.at('Birches')];
  const middle = { x: (a.x + b.x) / 2, y: a.y };
  const [atDots, nextDot, atBoxes] = [await pixel(own, middle), await pixel(own, off(a, 10, 0)), await pixel(own, off(middle, 0, -150))];
  const head = await pixel(own, off(b, -11, 2));
  said(atDots[3] > 0 && nextDot[3] > 0 && atBoxes[3] === 0 && head[3] > 0, `a line between two such things goes from dot to dot, its arrowhead at the dot (${atDots[3]}, ${nextDot[3]}, ${atBoxes[3]}, ${head[3]})`);
  await own.press(off(middle, 0, -150));
  const none = await own.page.evaluate(() => window.pressedLinks.length);
  await own.press(middle);
  const pressed = await own.page.evaluate(() => window.pressedLinks.join());
  said(none === 0 && pressed === 'Alder>Birches', `and is pressed there and not between the boxes (${none}, ${pressed})`);
  await own.page.close();
}

const ROW = [[-240, 0], [0, -200], [0, 200], [0, -200], [0, 200], [240, 0]];
const rowOf = (more = () => ({})) => ROW.map((beside, i) => thing(`e${i}`, i * 260, 0, beside, more(i)));
const IDS = ROW.map((_, i) => `e${i}`);

async function fitted() {
  for (const [name, initial, more, extent] of [
    ['', {}, () => ({}), false],
    [', by extent()', {}, () => ({}), true],
    [', across alone', { zoom: 'across' }, () => ({}), false],
    [', with pictures, by extent()', {}, (i) => ({ picture: field(`f${i}`) }), true],
  ]) {
    const own = await graph(rowOf(more), [], { initial });
    if (extent) {
      await own.page.evaluate(() => window.withExtent({ x: 0, y: 0, width: 1300, height: 0 }));
      await rested(own);
    }
    const cut = await wholeAll(own, IDS);
    const boxes = await own.surface.getAttribute('data-boxes');
    said(!cut.length && boxes === '6' && (await own.view()).scale > 0.3, `the whole graph is fitted with every box and dot whole in sight${name} (${boxes} boxes at ${(await own.view()).scale}; cut: ${cut.join('; ') || 'none'})`);
    await own.page.close();
  }
}

/** Things added at places said in pixels of the stage, in a graph held at a scale of 1. */
async function added(own, list) {
  const view = await own.view();
  const stage = await own.surface.boundingBox();
  const nodes = list.map(([id, x, y, beside]) => thing(id, view.x + x - stage.width / 2, view.y + y - stage.height / 2, beside));
  await own.page.evaluate((nodes) => window.change((was, links) => [[...was, ...nodes], links]), nodes);
  await rested(own);
}

async function partly() {
  const own = await graph([thing('Alder', 0, 0)], [], { initial: held(1) });
  await own.page.evaluate(() => window.withExtent({ x: -10, y: -10, width: 20, height: 20 }));
  await rested(own);
  const stage = await own.surface.boundingBox();
  // The first place is past the margin still drawn, its box on the stage; the second’s the other way round.
  await added(own, [['Under', 400, stage.height + 200, [0, -240]], ['Over', 900, 30, [0, -240]]]);
  const [under, over] = [await own.at('Under'), await own.at('Over')];
  const box = await pixel(own, off(under, 25, -240));
  said(under.y > stage.y + stage.height + 160 && box[3] === 255, `a box on the stage whose place is far off it is drawn, in a graph handed over in part (${Math.round(under.y)}: ${box[3]})`);
  const [dot, stem] = [await pixel(own, over), await pixel(own, off(over, 0, -15))];
  said(like(dot, KIND) && dot[3] === 255 && stem[3] > 0,`a dot and its stem are drawn where the box is out of sight (${dot}; ${stem[3]})`);

  const differ = [];
  let inked = 0;
  for (const [scale, x, y] of [[1, 2600, 1100], [1, 0, 0], [2.5, 4000, 700], [0.6, 2600, 1100], [1, 3000, 1500]]) {
    const both = await own.page.evaluate((one) => window.paintedBoth(one), { marks: 'boxes', titles: 'beside', beside: true, scale, x, y });
    inked += both.ink;
    if (both.differ) differ.push(`at ${scale}: ${both.differ} px`);
  }
  said(!differ.length && inked > 10000, `beside their places too, drawing only what is in sight gives the pixels that drawing all of it does (${differ.join('; ') || `${inked} px of ink, none differ`})`);
  await own.page.close();
}

async function arrows() {
  for (const [name, height, both] of [['', 860, true], [', in a stage too low for both', 220, false]]) {
    const own = await graph([thing('Alder', 0, 0)], [], { height, initial: { ...held(1), chosen: null } });
    await own.page.evaluate(() => window.withExtent({ x: -10, y: -10, width: 20, height: 20 }));
    await rested(own);
    await added(own, [['Birches', 1100, 40, [0, -230]]]);
    await own.page.evaluate(() => window.draw({ chosen: 'Alder', next: () => 'Birches', onChoose: (node) => window.draw({ chosen: node?.id ?? null }) }));
    await rested(own);
    await own.key('ArrowRight');
    await rested(own);
    const stage = await own.surface.boundingBox();
    const place = await own.at('Birches');
    const box = off(place, 0, -230);
    if (both) said((await own.chosen()) === 'Birches' && !(await wholeAll(own, ['Birches'])).length, `an arrow to a thing whose place is in sight and its box not brings both into sight${name} (${Math.round(box.y)}, ${Math.round(place.y)})`);
    else said((await own.chosen()) === 'Birches' && about(box.x, stage.x + stage.width / 2, 3) && box.y > stage.y + 40 && box.y < stage.y + stage.height / 2 + 3, `an arrow brings the box’s middle to the room’s${name} (${Math.round(box.x)},${Math.round(box.y)} in ${stage.width}×${stage.height})`);
    if (both) {
      await own.key('Alt+ArrowDown', 3);
      await own.key('f');
      await rested(own);
      said(!(await wholeAll(own, ['Birches'])).length, `F frames box and dot together (${JSON.stringify(await wholeAll(own, ['Birches']))})`);
    }
    await own.page.close();
  }
}

async function changed() {
  const own = await graph([thing('Alder', 0, 0, [0, -120])], [], { initial: held(1) });
  const move = (x, beside) => own.page.evaluate(([x, beside]) => window.change((nodes, links) => [nodes.map((one) => ({ ...one, at: { x, y: 0 }, beside })), links]), [x, beside]);
  const offset = async () => {
    const { boxes, dots } = await measured(own);
    return boxes.length === 1 && dots.length === 1 ? [boxes[0].x - dots[0].x, boxes[0].y - dots[0].y, dots[0].x] : null;
  };
  const stood = await offset();
  await move(0, { x: 90, y: 100 });
  await own.page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const now = await offset();
  said(!!stood && !!now && about(now[0], 90) && about(now[1], 100) && about(now[2], stood[2]), `a changed offset holds from the next frame, the dot where it was (${JSON.stringify([stood, now])})`);
  await rested(own);
  said((await framesAsked(own.page, 600)).asked === 0, 'and with motion off nothing more is drawn');

  await own.page.evaluate(() => (window.draw({ glide: true }), window.motion('on')));
  await rested(own);
  const start = (await offset())?.[2];
  await move(400, { x: -80, y: -140 });
  await own.page.waitForTimeout(70);
  const during = await offset();
  await rested(own, 700);
  const after = await offset();
  said(!!during && !!after && during[2] > start + 5 && during[2] < after[2] - 5 && about(during[0], -80) && about(during[1], -140), `a place that glides takes its box along at the new offset (${JSON.stringify([start, during, after])})`);
  await own.page.close();
}

async function sizes() {
  const small = { width: 80, height: 48 };
  for (const ratio of [1, 2]) {
    const things = [thing('Alder', -150, 0, null, { picture: field('same') }), thing('Birches', 150, 0, [0, -130], { picture: { ...field('same'), size: small } })];
    const own = await graph(things, [], { ratio, initial: held(1) });
    const { out } = await fields(own);
    const seen = out.map((one) => `${one.width}×${one.height}${one.whole && one.sharp ? '' : ' blurred'}`).sort();
    said(seen.join() === [`${144 * ratio}×${80 * ratio}`, `${72 * ratio}×${40 * ratio}`].sort().join(), `two sizes of the same steps stand side by side, sharp at a ratio of ${ratio} (${seen.join(', ')})`);
    await own.page.close();
  }
  const goes = (size) => ({ steps: [{ marks: [{ kind: 'circle', key: 'd', x: 150, y: 300, size: 200, tone: 'yellow', words: 'Dot' }], rest: 100 }, { marks: [{ kind: 'circle', key: 'd', x: 850, y: 300, size: 200, tone: 'yellow', words: 'Dot' }], ms: 900, ease: 'linear' }], ...(size ? { size } : {}) });
  const own = await graph([thing('Alder', -150, 0, null, { picture: goes() }), thing('Birches', 150, 0, [0, -130], { picture: goes(small) })], [], { initial: held(1) });
  await own.page.evaluate(() => window.motion('on'));
  const picture = async (id, beside, size) => {
    const at = off(await own.at(id), 0, beside);
    return own.page.evaluate(([x, y, w, h]) => {
      const canvas = document.querySelector('.mg-graph-canvas');
      const box = canvas.getBoundingClientRect();
      return canvas.getContext('2d').getImageData(Math.round(x - box.left - w / 2), Math.round(y - box.top), w, h).data.join();
    }, [at.x, at.y - (size.height + 30) / 2 + 3, size.width - 6, size.height - 6]);
  };
  const still = await picture('Birches', -130, small);
  await own.press(off(await own.at('Birches'), 0, -130));
  const [played, other] = [new Set(), new Set()];
  for (let i = 0; i < 14; i += 1) {
    played.add(await picture('Birches', -130, small));
    other.add(await picture('Alder', 0, { width: 160, height: 96 }));
    await own.page.waitForTimeout(80);
  }
  await rested(own, 900);
  said(played.size > 2 && other.size === 1 && (await picture('Birches', -130, small)) === still, `the smaller one plays as it is chosen, in its own room, and stands still again (${played.size} seen, the other ${other.size})`);
  await own.page.close();
}

/** How wide a dot is: what the row of pixels through its middle holds of it, however strong it is drawn. */
const wide = (own, point) =>
  own.page.evaluate(({ x, y }) => {
    const canvas = document.querySelector('.mg-graph-canvas');
    const at = canvas.getBoundingClientRect();
    const ratio = canvas.width / at.width;
    const data = canvas.getContext('2d').getImageData(Math.floor((x - at.left) * ratio) - 12 * ratio, Math.floor((y - at.top) * ratio), 24 * ratio + 1, 1).data;
    const alphas = [...data].filter((_, i) => i % 4 === 3);
    const most = Math.max(...alphas);
    return most ? alphas.reduce((sum, one) => sum + one, 0) / most / ratio : 0;
  }, point);
const five = (across) => about(across, 10, 0.6);

async function oneSize() {
  // Where the others stand, in pixels from the first: all well above it, so that no line crosses the row of its dot.
  const round = [[-300, -230], [-200, -270], [-100, -300], [100, -300], [200, -270], [300, -230]];
  for (const scale of [0.1, 1, 3]) {
    const seen = [];
    for (const count of [0, 6]) {
      const others = round.map(([x, y], i) => thing(`n${i}`, x / scale, y / scale));
      const own = await graph([thing('Alder', 0, 0, [0, -120]), ...others], others.slice(0, count).map((one) => ({ from: 'Alder', to: one.id })), { initial: held(scale) });
      seen.push(await wide(own, await own.at('Alder')));
      await own.page.close();
    }
    said(seen.every(five), `at a scale of ${scale} the dot is 10 px across, with no link and with six (${seen.map((one) => one.toFixed(2))})`);
    const own = await graph([thing('Alder', 0, 0, [0, -120]), thing('Cedar', 30 / scale, 0, [0, -120])], [], { initial: held(scale) });
    const both = [await wide(own, await own.at('Alder')), await wide(own, await own.at('Cedar'))];
    const boxes = await own.surface.getAttribute('data-boxes');
    said(boxes === '1' && both.every(five), `at a scale of ${scale} one with no room for its box is a dot of the same size (${boxes} box; ${both.map((one) => one.toFixed(2))})`);
    await own.page.close();
  }
}

async function leaving() {
  const own = await graph([thing('Alder', -200, 0, [0, -120]), thing('Cedar', 200, 0, [0, -120]), thing('Dogwood', 220, 0, [0, -120])], [], { initial: held(1) });
  // Things fade out only in a graph handed over whole, so the app is told of no view here.
  await own.page.evaluate(() => (window.draw({ glide: true, onView: undefined }), window.motion('on')));
  await rested(own);
  const points = [await own.at('Cedar'), await own.at('Dogwood')];
  await own.page.evaluate(() => window.change((nodes, links) => [nodes.filter((one) => one.id === 'Alder'), links]));
  await own.page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const going = [await wide(own, points[0]), await wide(own, points[1])];
  await rested(own, 900);
  const gone = [await wide(own, points[0]), await wide(own, points[1])];
  said(going.every(five) && gone.every((one) => one === 0), `a dot keeps its size on its way out, with its box and without (${going.map((one) => one.toFixed(2))}, then ${gone})`);
  await own.page.close();
}

/** The canvas's pixels in a rectangle of the page. */
const region = (own, { x, y }, width, height) =>
  own.page.evaluate(([x, y, width, height]) => {
    const canvas = document.querySelector('.mg-graph-canvas');
    const at = canvas.getBoundingClientRect();
    return canvas.getContext('2d').getImageData(Math.round(x - width / 2 - at.left), Math.round(y - height / 2 - at.top), width, height).data.join();
  }, [x, y, width, height]);

async function switched() {
  const picture = field('same');
  const own = await graph([thing('Alder', -250, 100, [0, -150], { picture }), thing('Birches', 250, 100, [0, -150])], [], { initial: held(1) });
  const look = async () => {
    const [a, b] = [await own.at('Alder'), await own.at('Birches')];
    const size = await own.size('Alder');
    const tall = size.height + 96;
    return {
      line: (await pixel(own, { x: (a.x + b.x) / 2, y: a.y }))[3],
      place: JSON.stringify([a, b]),
      view: await own.raw(),
      // Inside the box's edge and corners, which no line shows through.
      box: `${await own.surface.getAttribute('data-boxes')} ${await region(own, off(a, 0, -150), 148, tall - 12)}`,
      picture: await region(own, off(a, 0, -150 - tall / 2 + 48), 140, 80),
      // The half of each dot the line does not reach, as far out as a grown dot would be.
      dot: `${await region(own, off(a, -5, 0), 10, 18)} ${await region(own, off(b, 5, 0), 10, 18)}`,
    };
  };
  const before = await look();
  const between = [{ from: 'Alder', to: 'Birches' }];
  const [changed, lines] = [new Set(), []];
  for (const on of [true, false, true, false, true, false]) {
    await own.page.evaluate((links) => window.change((nodes) => [nodes, links]), on ? between : []);
    await rested(own, 100);
    const now = await look();
    lines.push(now.line > 0 === on);
    for (const part of ['place', 'view', 'box', 'picture', 'dot']) if (now[part] !== before[part]) changed.add(part);
  }
  said(lines.every(Boolean) && !changed.size, `lines switched on and off change the lines and nothing else (${lines.filter(Boolean).length} of 6 as switched; changed: ${[...changed].join(', ') || 'nothing'})`);
  await own.page.close();
}

async function farEnd() {
  const own = await graph([thing('Alder', 0, 0, [0, -120])], [], { initial: held(1) });
  await own.page.evaluate(() => window.withExtent({ x: -10, y: -10, width: 20, height: 20 }));
  await rested(own);
  const stage = await own.surface.boundingBox();
  await added(own, [['Far', stage.width + 2000, stage.height / 2 + 300, [0, -120]]]);
  await own.page.evaluate(() => window.change((nodes) => [nodes, [{ from: 'Alder', to: 'Far' }]]));
  await rested(own);
  const [a, b] = [await own.at('Alder'), await own.at('Far')];
  const x = stage.x + stage.width - 4;
  const edge = { x, y: a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x) };
  const drawn = (await pixel(own, edge))[3];
  await own.press(edge);
  const pressed = await own.page.evaluate(() => window.pressedLinks.join());
  said(b.x > stage.x + stage.width + 1000 && drawn > 0 && pressed === 'Alder>Far', `a line to a thing handed over far outside the stage is drawn to the stage’s edge and pressed there (${Math.round(b.x)}: ${drawn}, ${pressed || 'nothing'})`);
  await own.page.close();
}

/** For the card: one graph, its boxes on their places, and above and below the line with a quieter row of small ones. */
async function pair() {
  await mkdir('test/out', { recursive: true });
  const names = ['Oak felled', 'Sea wall', 'Wheel raised', 'First tide', 'First meal', 'Stone replaced'];
  const scene = (beside) => {
    const main = names.map((label, i) => ({ id: `m${i}`, label, kind: 'event', second: `Spring, year ${i + 1}`, at: { x: i * 130, y: 0 }, picture: field(`m${i}`), ...(beside ? { beside: { x: 0, y: i % 2 ? 105 : -105 } } : {}) }));
    const quiet = ['Flood', 'Frost', 'Fair'].map((label, i) => ({ id: `q${i}`, label, kind: 'weather', at: { x: 65 + i * 260, y: 0 }, picture: { ...field(`q${i}`), size: { width: 80, height: 48 } }, ...(beside ? { beside: { x: 0, y: 225 * (i % 2 ? -1 : 1) } } : {}) }));
    return [...main, ...quiet];
  };
  const line = [0, 1, 2, 3, 4].map((i) => ({ from: `m${i}`, to: `m${i + 1}` }));
  for (const [name, beside] of [['on', false], ['beside', true]]) {
    const own = await opening({ width: 1100, height: 640, things: [scene(beside), line], initial: { tools: false } });
    await rested(own);
    await own.surface.screenshot({ path: `test/out/graph-beside-${name}.png` });
    await own.page.close();
  }
}

try {
  for (const work of [distances, colours, lines, fitted, partly, arrows, changed, sizes, oneSize, leaving, switched, farEnd, ...(process.argv.includes('--shots') ? [pair] : [])]) {
    // Each by itself, so that one that cannot run says so and the rest are seen.
    await work().catch((error) => said(false, `${work.name} could not run: ${error.message.split('\n')[0]}`));
  }
  assert.deepEqual(errors, []);
  said(true, 'no page errors');
} finally {
  await browser.close();
}
process.exit(end('graphbeside'));
