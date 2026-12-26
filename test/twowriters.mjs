// One document in two pages. Each writer receives the other one's text after every letter.
//   node test/twowriters.mjs [address]
import assert from 'node:assert/strict';
import { launch } from '../src/check/browser.mjs';

const browser = await launch();
const address = process.argv[2] ?? 'http://127.0.0.1:7791';
const errors = [];

function mount({ kind, initial, room }) {
  const { kit, jsx, preact } = window.moonglassParts;
  const stage = document.getElementById('writers') ?? document.body.appendChild(document.createElement('div'));
  stage.id = 'writers';
  stage.style.cssText = 'position:fixed;inset:0;z-index:60;background:var(--mg-panel-solid);color:var(--mg-text);padding:16px';
  preact.render(null, stage);
  const onChange = (text) => {
    window.written = text;
    window.show(window.refuse ? initial : text);
  };
  window.show = (text, editable = true) => {
    const props = kind === 'CodeView' ? { text, editable, roomBelow: room, find: false, tall: '180px' } : { value: text, height: 180 };
    preact.render(jsx.jsx(kit[kind], { ...props, label: 'Plan', onChange }), stage);
  };
  window.show(initial);
}

async function open(kind, initial, room = 0) {
  const page = await browser.newPage({ viewport: { width: 780, height: 440 } });
  page.setDefaultTimeout(6000);
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(address + '/?still&tier=flat');
  await page.waitForFunction(() => window.moonglassParts && window.moonglassDemo?.app);
  await page.evaluate(mount, { kind, initial, room });
  return page;
}

const box = (page) => page.locator('#writers textarea');
const select = (page, start, end = start, direction = 'forward') => box(page).evaluate((area, args) => {
  area.focus();
  area.setSelectionRange(...args);
}, [start, end, direction]);
const show = (page, text) => page.evaluate((value) => window.show(value), text);

async function alternate(kind) {
  const initial = 'First: .\nOther: .';
  const a = await open(kind, initial);
  const b = await open(kind, initial);
  await select(a, initial.indexOf('.'));
  await select(b, initial.lastIndexOf('.'));
  for (const [one, two] of [['r', 's'], ['e', 'k'], ['d', 'y']]) {
    for (const [writer, reader, letter] of [[a, b, one], [b, a, two]]) {
      await writer.keyboard.insertText(letter);
      const text = await writer.evaluate(() => window.written);
      await show(reader, text);
    }
  }
  const texts = await Promise.all([box(a).inputValue(), box(b).inputValue()]);
  console.log(kind, JSON.stringify(texts));
  await a.close();
  await b.close();
  return texts;
}

async function redraw() {
  const page = await open('MarkdownEditor', 'plan');
  const area = box(page);
  const caret = () => area.evaluate((el) => [el.selectionStart, el.selectionEnd]);
  const opening = await caret();
  await page.evaluate(() => { window.refuse = true; });
  await select(page, 2);
  await page.keyboard.insertText('x');
  assert.equal(await page.evaluate(() => window.written), 'plxan');
  const refused = await area.inputValue();
  await page.locator('#writers button:has-text("Read")').click();
  await area.waitFor({ state: 'detached' });
  await show(page, 'revised');
  await page.locator('#writers button:has-text("Write")').click();
  const returning = await caret();
  await page.close();
  return { opening, refused, returning };
}

async function interrupted(kind) {
  const page = await open(kind, 'plan');
  const area = box(page);
  await area.focus();
  await area.dispatchEvent('compositionstart');
  if (kind === 'CodeView') await page.evaluate(() => window.show('plan', false));
  else await page.locator('#writers button:has-text("Read")').click();
  await area.waitFor({ state: 'detached' });
  if (kind === 'CodeView') await show(page, 'plan');
  else await page.locator('#writers button:has-text("Write")').click();
  await area.waitFor();
  await show(page, 'outside');
  const text = await area.inputValue();
  await page.close();
  return text;
}

async function outside(kind) {
  const room = kind === 'CodeView' ? 4 : 0;
  const tail = '\n'.repeat(room);
  const initial = 'alpha beta\n' + ('x'.repeat(240) + '\n').repeat(60) + 'done';
  const page = await open(kind, initial, room);
  const area = box(page);
  const position = () => area.evaluate((el) => {
    const scroll = el.closest('.mg-code-box') ?? el;
    return [el.selectionStart, el.selectionEnd, el.selectionDirection, scroll.scrollLeft, scroll.scrollTop];
  });
  await select(page, 6, 10, 'backward');
  await area.evaluate((el) => {
    const scroll = el.closest('.mg-code-box') ?? el;
    scroll.scrollTo(120, 300);
  });
  const before = await position();
  assert.equal(before[4], 300);
  if (room) assert.equal(before[3], 120);
  await show(page, '🌍 ' + initial);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  assert.deepEqual(await position(), [9, 13, 'backward', ...before.slice(3)]);
  if (room) {
    await select(page, initial.length + 5);
    await show(page, initial);
    assert.equal((await position())[0], initial.length + 2);
  }

  await show(page, 'ab');
  await select(page, 1);
  await show(page, 'aXYb');
  assert.equal((await position())[0], 1);
  await area.dispatchEvent('compositionstart');
  await show(page, '1aXYb');
  await show(page, '12aXYb');
  assert.equal(await area.inputValue(), 'aXYb' + tail);
  await area.dispatchEvent('compositionend');
  assert.equal(await area.inputValue(), '12aXYb' + tail);
  assert.equal((await position())[0], 3);

  await page.keyboard.insertText('z');
  assert.equal(await area.inputValue(), '12azXYb' + tail);
  await page.keyboard.press('Control+z');
  assert.equal(await area.inputValue(), '12aXYb' + tail);
  await page.keyboard.insertText('k');
  await show(page, '312akXYb');
  await page.keyboard.press('Control+z');
  assert.equal(await area.inputValue(), '312akXYb' + tail);
  console.log(kind, 'kept the backward selection, scroll and local undo, waited for composition and left outside text out of undo');
  await page.close();
}

try {
  const observations = {
    ...await redraw(),
    codeAfterComposition: await interrupted('CodeView'),
    markdownAfterComposition: await interrupted('MarkdownEditor'),
  };
  console.log(observations);
  assert.deepEqual(observations, {
    opening: [4, 4], refused: 'plan', returning: [7, 7],
    codeAfterComposition: 'outside', markdownAfterComposition: 'outside',
  });
  const results = [];
  for (const kind of ['CodeView', 'MarkdownEditor']) results.push(...await alternate(kind));
  assert.deepEqual(results, Array(4).fill('First: red.\nOther: sky.'));
  for (const kind of ['CodeView', 'MarkdownEditor']) await outside(kind);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
