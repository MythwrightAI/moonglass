// A new line of code under the one before (decision 0231), written by the keys in `CodeView` on a page of its own: a
// Python function with no space typed at the start of a line, each new line and step back one Ctrl+Z, with and without
// room below; a new line said with no key; what is left to the browser; an app's offers; Tab; and a box with no step.
//
//   node test/newline.mjs [--shot <file.png>]     it needs ./build's node_modules and no server
//
// `--shot` writes what the box holds after the function's keys, with a step and without.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { launch } from '../src/check/browser.mjs';

const contents = `
import './src/styles/moonglass.css';
import { h, render } from 'preact';
import { CodeView } from './src/preact/code.tsx';

const offering = { names: ['python'], offers: () => [{ name: 'print', insert: 'print' }] };
window.show = ({ text = '', offers = false, ...props }, stage = 'stage') => {
  window.written = text;
  const into = document.getElementById(stage);
  render(null, into);
  render(h(CodeView, { text, label: 'Plan', lang: 'python', editable: true, find: false, tall: '320px', ...(offers ? { language: offering } : {}), ...props, onChange: (now) => (window.written = now) }), into);
};
`;
const bundle = await build({ stdin: { resolveDir: process.cwd(), loader: 'js', contents }, bundle: true, write: false, outdir: 'out', jsx: 'automatic', jsxImportSource: 'preact' });
const file = (ending) => bundle.outputFiles.find((one) => one.path.endsWith(ending)).text;
const html = '<!doctype html><html data-tier="flat"><body style="margin:0;padding:16px;background:var(--mg-panel-solid);color:var(--mg-text)"><div id="stage"></div></body></html>';

const browser = await launch();
const errors = [];
const failed = [];

async function open() {
  const page = await browser.newPage({ viewport: { width: 780, height: 420 } });
  page.setDefaultTimeout(6000);
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setContent(html);
  await page.addStyleTag({ content: file('.css') });
  await page.addScriptTag({ content: file('.js') });
  return page;
}

const page = await open();
const box = page.locator('textarea');
const value = () => box.inputValue();
const written = () => page.evaluate(() => window.written);
const listed = () => page.locator('.mg-code-help').count();
/** A box of its own: the text, and the caret at its end or round what is marked. */
async function show(props, from, to = from) {
  await page.evaluate((props) => window.show(props), props);
  await box.evaluate((area, [from, to]) => {
    area.focus();
    const end = window.written.length;
    area.setSelectionRange(from ?? end, to ?? from ?? end);
  }, [from, to]);
}
/** One change by the keys, taken back by one Ctrl+Z and done again by Ctrl+Shift+Z; what it came to. */
async function oneStep(press, comes, said) {
  const before = await value();
  await press();
  const after = await value();
  if (comes !== undefined) assert.equal(after, comes, said);
  await page.keyboard.press('Control+z');
  assert.equal(await value(), before, `${said}: one Ctrl+Z takes it back`);
  await page.keyboard.press('Control+Shift+z');
  assert.equal(await value(), after, `${said}: Ctrl+Shift+Z does it again`);
}
async function writes(keys, undone) {
  for (const sign of keys) {
    const key = sign === '⏎' ? 'Enter' : sign === '⌫' ? 'Backspace' : null;
    if (!key) await page.keyboard.type(sign);
    else if (undone) await oneStep(() => page.keyboard.press(key), undefined, `${key} after ${JSON.stringify(await written())}`);
    else await page.keyboard.press(key);
  }
}
const KEYS = 'def total(n):⏎s = 0⏎for i in range(n):⏎s += i⏎⌫return s⏎⌫print(total(4))';
const FUNCTION = 'def total(n):\n    s = 0\n    for i in range(n):\n        s += i\n    return s\nprint(total(4))';

async function one(name, work) {
  try {
    await work();
    console.log(`ok   ${name}`);
  } catch (error) {
    failed.push(name);
    console.log(`FAIL ${name}\n     ${String(error.message).split('\n').slice(0, 6).join('\n     ')}`);
  }
}

try {
  for (const roomBelow of [0, 3]) {
    await one(`a function with a loop, no space typed at the start of a line, each change one Ctrl+Z (roomBelow ${roomBelow})`, async () => {
      await show({ indent: 4, roomBelow });
      await writes(KEYS, true);
      assert.equal(await written(), FUNCTION);
      assert.equal(await value(), FUNCTION + '\n'.repeat(roomBelow));
    });
  }

  await one('Enter in the place of all that is marked, down into the room, is one change', async () => {
    const text = 'if x:\n    y = 1';
    await show({ indent: 4, roomBelow: 3, text }, 11, text.length + 3);
    await oneStep(() => page.keyboard.press('Enter'), 'if x:\n    y\n    \n\n\n', 'Enter');
    assert.equal(await written(), 'if x:\n    y\n    ');
  });

  await one('a new line put in with no key at all', async () => {
    await show({ indent: 4, text: 'if x:' });
    await box.evaluate((area) => {
      window.events = [];
      area.addEventListener('beforeinput', (event) => window.events.push(`${event.inputType} ${JSON.stringify(event.data)}`));
    });
    await oneStep(() => page.keyboard.insertText('\n'), 'if x:\n    ', 'a new line');
    console.log(`     it comes as ${await page.evaluate(() => window.events[0])}`);
  });

  await one('a word being put together, a change that cannot be stopped and a paste are left alone', async () => {
    await show({ indent: 4, roomBelow: 3, text: 'if x:\n    ' });
    const left = await box.evaluate((area) => [
      ['insertLineBreak', { isComposing: true }], ['deleteContentBackward', { isComposing: true }],
      ['insertLineBreak', { cancelable: false }], ['deleteContentBackward', { cancelable: false }],
      ['insertFromPaste', { data: '\n' }],
    ].map(([inputType, more]) => {
      const event = new InputEvent('beforeinput', { inputType, cancelable: true, bubbles: true, ...more });
      area.dispatchEvent(event);
      return event.defaultPrevented;
    }));
    assert.deepEqual(left, Array(5).fill(false));
    assert.equal(await value(), 'if x:\n    \n\n\n');
  });

  await one('where the browser writes nothing for a page, a plain new line and one space fewer', async () => {
    for (const roomBelow of [0, 3]) {
      await show({ indent: 4, roomBelow, text: 'if x:' });
      await page.evaluate(() => (document.execCommand = () => false));
      await page.keyboard.press('Enter');
      assert.equal(await written(), 'if x:\n');
      await show({ indent: 4, roomBelow, text: '    ' });
      await page.keyboard.press('Backspace');
      assert.equal(await written(), '   ');
      await page.evaluate(() => delete document.execCommand);
    }
  });

  await one('an app’s offers: Enter takes one, and after a new line or a step back the list stays closed', async () => {
    for (const roomBelow of [0, 3]) {
      await show({ indent: 4, roomBelow, offers: true, text: 'if x:' });
      await page.keyboard.press('Enter');
      assert.equal(await value(), 'if x:\n    ' + '\n'.repeat(roomBelow));
      assert.equal(await listed(), 0, 'closed after a new line');
      await page.keyboard.type('p');
      assert.equal(await listed(), 1, 'open as a letter is typed');
      await page.keyboard.press('Enter');
      assert.equal(await written(), 'if x:\n    print', 'Enter takes the offer');
      await page.keyboard.press('Enter');
      await page.keyboard.press('Backspace');
      assert.equal(await written(), 'if x:\n    print\n');
      assert.equal(await listed(), 0, 'closed after a step back');
    }
  });

  await one('an app’s offers stay closed after a new line that takes the room, with a step and without', async () => {
    // With no step first: the room below opened the list so before there was one.
    for (const indent of [undefined, 4]) {
      await show({ indent, roomBelow: 3, offers: true, text: 'ab' }, 1, 5);
      await page.keyboard.press('Enter');
      // The new line stands where the room begins, so it is the room's and the text is shorter.
      assert.equal(await written(), 'a');
      assert.equal(await value(), 'a\n\n\n');
      assert.equal(await listed(), 0, `indent ${indent}`);
    }
  });

  await one('an app’s offers stay closed after Tab, a new line said as a letter and a paste into the room', async () => {
    await show({ indent: 4, offers: true });
    await page.keyboard.press('Tab');
    assert.equal(await listed(), 0, 'closed after Tab');
    await page.keyboard.press('Enter');
    assert.equal(await written(), '    \n    ', 'so Enter is a new line');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await listed(), 0, 'closed after Shift+Tab');
    for (const roomBelow of [0, 3]) {
      await show({ indent: 4, roomBelow, offers: true, text: 'a = 1' });
      await page.keyboard.insertText('\n');
      assert.equal(await written(), 'a = 1\n');
      assert.equal(await listed(), 0, 'closed after a new line said as a letter');
      await page.keyboard.type('p');
      assert.equal(await listed(), 1, 'and open on the letter after it');
    }
    await show({ indent: 4, roomBelow: 3, offers: true, text: 'ab' }, 3);
    await box.evaluate((area) => area.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertFromPaste', data: 'xy', cancelable: true, bubbles: true })));
    assert.equal(await value(), 'ab\nxy\n\n\n');
    assert.equal(await listed(), 0, 'closed after a paste');
  });

  await one('Enter with a word still being put together, as a phone’s keyboard leaves it, keeps the word and the spaces', async () => {
    const ime = await page.context().newCDPSession(page);
    for (const roomBelow of [0, 3]) {
      await show({ indent: 4, roomBelow, text: 'if x:\n    ' });
      await ime.send('Input.imeSetComposition', { text: 'abc', selectionStart: 3, selectionEnd: 3 });
      assert.equal(await value(), 'if x:\n    abc' + '\n'.repeat(roomBelow));
      await page.keyboard.press('Enter');
      await page.keyboard.type('d');
      assert.equal(await written(), 'if x:\n    abc\n    d');
      assert.equal(await value(), 'if x:\n    abc\n    d' + '\n'.repeat(roomBelow));
    }
  });

  await one('Tab and Shift+Tab go by the same step', async () => {
    await show({ indent: 4, text: 'a' });
    await oneStep(() => page.keyboard.press('Tab'), 'a    ', 'Tab');
    await show({ indent: 4, text: '    x' }, 5);
    await page.keyboard.press('Tab');
    assert.equal(await value(), '    x    ');
    await show({ indent: 4, text: '      x\n    y' }, 0, 13);
    await oneStep(() => page.keyboard.press('Shift+Tab'), '  x\ny', 'Shift+Tab');
  });

  await one('with no step said, or none that can be, the keys do what they did', async () => {
    for (const indent of [undefined, 0, 9, 2.5]) {
      for (const roomBelow of [0, 3]) {
        const tail = '\n'.repeat(roomBelow);
        await show({ indent, roomBelow, text: 'def f():\n    x = 1' });
        await oneStep(() => page.keyboard.press('Enter'), 'def f():\n    x = 1\n' + tail, `Enter, indent ${indent}`);
        await show({ indent, roomBelow, text: '    ' });
        await page.keyboard.press('Backspace');
        assert.equal(await value(), '   ' + tail);
        await page.keyboard.press('Tab');
        assert.equal(await value(), '     ' + tail);
        await page.keyboard.press('Shift+Tab');
        assert.equal(await value(), '   ' + tail);
      }
    }
  });

  const shot = process.argv[process.argv.indexOf('--shot') + 1];
  if (process.argv.includes('--shot')) {
    await page.setViewportSize({ width: 780, height: 300 });
    await page.evaluate(() => {
      document.getElementById('stage').outerHTML = '<div style="display:flex;gap:16px"><section style="flex:1"><h3>As it was</h3><div id="was"></div></section><section style="flex:1"><h3>With indent={4}</h3><div id="is"></div></section></div>';
    });
    for (const [stage, indent] of [['was', undefined], ['is', 4]]) {
      await page.evaluate(([indent, stage]) => window.show({ indent }, stage), [indent, stage]);
      await page.locator(`#${stage} textarea`).focus();
      await writes(KEYS, false);
    }
    await page.screenshot({ path: shot });
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
if (failed.length) {
  console.log(`newline: ${failed.length} failed`);
  process.exit(1);
}
console.log('newline: all as said');
