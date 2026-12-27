// One document in two pages. Each writer receives the other one's text after every letter.
//   node test/twowriters.mjs [address]
import assert from 'node:assert/strict';
import { launch } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const browser = await launch();
const address = await ownPage();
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

const box = (page) => page.locator('#writers textarea, #writers input');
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

const otherBoxes = ['TextBox', 'Inspector', 'OptionsList', 'TitleField', 'FindWords', 'InboxLines', 'RuleBoxes'];
function field({ kind, initial }) {
  const { kit, jsx, preact } = window.moonglassParts;
  const stage = document.getElementById('writers');
  preact.render(null, stage);
  const noop = () => {};
  const input = (words) => window.show(window.refuse ? initial : words);
  const done = (words) => {
    if (window.refuse) return 'Please try again.';
    window.show(words);
  };
  const source = { listen: () => noop, lines: () => [] };
  window.refuse = false;
  window.show = (value) => {
    const props = {
      TextBox: { value, onInput: input },
      Inspector: { look: 'details', parts: [{ fields: [{ id: 'plan', label: 'Plan', kind: 'lines', value }] }], onChange: (_, words) => done(words) },
      OptionsList: { options: [{ name: 'Open', colour: 'blue', about: value }], onColour: noop, onAbout: (_, words) => done(words) },
      TitleField: { value, onDone: done },
      FindWords: { words: value, open: true, onWords: input, onOpen: noop },
      InboxLines: { source, seek: { value, placeholder: 'Find', onInput: input } },
      RuleBoxes: { rule: { field: 'title', op: 'is', value }, fields: ['title'], ops: [{ id: 'is', said: 'is' }], at: '1', onChange: (rule) => input(rule.value) },
    };
    preact.render(jsx.jsx(kit[kind], { label: 'Plan', ...props[kind] }), stage);
  };
  window.show(initial);
}

async function prepare(page, kind, initial) {
  await page.evaluate(field, { kind, initial });
  if (kind === 'OptionsList') {
    await page.locator('#writers .mg-option-colour').click();
    await page.waitForFunction(() => document.activeElement.matches('.mg-options-colour'));
  }
}

async function receive(page, words) {
  await show(page, words);
  await page.waitForFunction((words) => document.querySelector('#writers textarea, #writers input').value === words, words);
}

async function checkFields() {
  const a = await open('TextBox', 'plan');
  const b = await open('TextBox', 'plan');
  const position = () => box(a).evaluate((el) => [el.selectionStart, el.selectionEnd, el.selectionDirection]);
  const failures = [];
  for (const kind of otherBoxes) {
    await prepare(a, kind, 'alpha beta');
    if (kind === 'TitleField') {
      await box(a).focus();
      assert.deepEqual((await position()).slice(0, 2), [0, 0], 'the title opens as before');
    }
    await select(a, 2);
    await receive(a, 'alpha beta!');
    const [caret] = await position();
    const initial = 'First: . Other: .';
    await prepare(a, kind, initial);
    await prepare(b, kind, initial);
    await select(a, initial.indexOf('.'));
    await select(b, initial.lastIndexOf('.'));
    for (const [one, two] of [['r', 's'], ['e', 'k'], ['d', 'y']]) {
      for (const [writer, reader, letter] of [[a, b, one], [b, a, two]]) {
        await writer.keyboard.insertText(letter);
        // Some boxes commit on blur. Share their live draft without moving the keyboard.
        await receive(reader, await box(writer).inputValue());
      }
    }
    const texts = await Promise.all([box(a).inputValue(), box(b).inputValue()]);
    console.log(kind, 'caret after append', caret, JSON.stringify(texts));
    if (caret !== 2 || texts.some((text) => text !== 'First: red. Other: sky.')) failures.push(kind);
  }
  assert.deepEqual(failures, []);
  for (const kind of otherBoxes) {
    await prepare(a, kind, 'alpha beta');
    await select(a, 6, 10, 'backward');
    await receive(a, '🌍 alpha beta');
    assert.deepEqual(await position(), [9, 13, 'backward'], kind);
    await select(a, 5);
    await box(a).dispatchEvent('compositionstart');
    await show(a, '1🌍 alpha beta');
    await show(a, '12🌍 alpha beta');
    await a.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.equal(await box(a).inputValue(), '🌍 alpha beta', kind);
    await box(a).dispatchEvent('compositionend');
    await a.waitForFunction(() => document.querySelector('#writers textarea, #writers input').value === '12🌍 alpha beta');
    assert.equal((await position())[0], 7, kind);
    await a.keyboard.insertText('z');
    assert.equal(await box(a).inputValue(), '12🌍 alzpha beta', kind);
    await a.keyboard.press('Control+z');
    assert.equal(await box(a).inputValue(), '12🌍 alpha beta', kind);

    // Ending a composition also keeps a local edit in boxes whose app hears it only on blur.
    await prepare(a, kind, 'plan');
    await select(a, 2);
    await box(a).dispatchEvent('compositionstart');
    await a.keyboard.insertText('é');
    await box(a).dispatchEvent('compositionend');
    await a.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    assert.equal(await box(a).inputValue(), 'pléan', kind);
    await box(a).blur();

    await prepare(a, kind, 'plan');
    await a.evaluate(() => { window.refuse = true; });
    await select(a, 2);
    await a.keyboard.insertText('x');
    if (kind === 'TitleField' || kind === 'OptionsList') await box(a).blur();
    if (kind === 'Inspector') {
      await a.keyboard.press('Control+Enter');
      await a.locator('#writers .mg-inspect-wrong').waitFor();
      // A refused save keeps the draft for correction until Escape.
      assert.equal(await box(a).inputValue(), 'plxan');
      await a.keyboard.press('Escape');
    }
    await a.waitForFunction(() => document.querySelector('#writers textarea, #writers input').value === 'plan');
    console.log(kind, 'kept selection, composition, local undo and refusal behaviour');
  }
  await a.close();
  await b.close();
}

try {
  await checkFields();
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
