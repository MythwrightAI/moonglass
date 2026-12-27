// A thing's details written in while the change before is still being saved (moonglass-382): an Inspector whose app's answers
// and news are let go by hand, one by one, in every order. What is typed stays until the person saves it or puts it back, for
// one line, many lines and a day; a colour dragged never goes back to an earlier one; and what somebody else writes, an undo or
// another thing opened still shows.
//
//   node test/savedwhile.mjs [address] [only]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const only = process.argv.slice(2).filter((one) => !one.startsWith('--'))[1];
const { said, end } = reporter();
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 780, height: 620 } });
page.setDefaultTimeout(4000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));

function mount({ kind, value, options }) {
  const { kit, jsx, preact } = window.moonglassParts;
  const stage = document.getElementById('saved') ?? document.body.appendChild(document.createElement('div'));
  stage.id = 'saved';
  stage.style.cssText = 'position:fixed;left:0;top:0;width:460px;height:200px;z-index:60;background:var(--mg-panel-solid);color:var(--mg-text);padding:16px';
  preact.render(null, stage);
  window.asks = [];
  const onChange = (id, told) => new Promise((done, fail) => window.asks.push({ told, done, fail }));
  window.news = (now) => preact.render(jsx.jsx(kit.Inspector, { look: 'details', today: '2026-12-27', parts: [{ fields: [{ id: 'plan', label: 'Plan', kind, value: now, options }] }], onChange }), stage);
  window.news(value);
}

/** One of the other boxes, held as an app holds it: `news` is what the app says, `asks` what it was told (moonglass-383). */
function mountBox({ what, value }) {
  const { kit, jsx, preact } = window.moonglassParts;
  const stage = document.getElementById('saved') ?? document.body.appendChild(document.createElement('div'));
  stage.id = 'saved';
  stage.style.cssText = 'position:fixed;left:0;top:0;width:460px;height:330px;z-index:60;background:var(--mg-panel-solid);color:var(--mg-text);padding:16px';
  preact.render(null, stage);
  window.asks = [];
  const asked = (told) => new Promise((done, fail) => window.asks.push({ told, done, fail }));
  const heard = (told) => void window.asks.push({ told, done: () => {}, fail: () => {} });
  // An app that keeps a colour as it is told it.
  const kept = (told) => (heard(told), queueMicrotask(() => window.news(told)));
  const make = {
    title: (now) => jsx.jsx(kit.TitleField, { label: 'Title', value: now, onDone: asked }),
    about: (now) => jsx.jsx(kit.OptionsList, { label: 'Status', options: [{ name: 'Open', colour: 'blue', about: now }], onOrder: () => {}, onColour: () => {}, onAbout: (_name, about) => asked(about) }),
    day: (now) => jsx.jsx(kit.DateField, { label: 'Due', value: now, today: '2026-12-27', onChange: heard }),
    number: (now) => jsx.jsx(kit.NumberBox, { label: 'Cars', value: now, onChange: heard }),
    colour: (now) => jsx.jsx(kit.ColourField, { label: 'Colour', value: now, onChange: kept }),
    swatch: (now) => jsx.jsx(kit.Swatch, { label: 'Colour', value: now, onChange: kept }),
    tags: (now) => jsx.jsx(kit.TagBox, { label: 'Extras', tags: now, all: ['a', 'b', 'c', 'd'], onChange: asked }),
    pills: (now) => jsx.jsx(kit.PillBox, { label: 'Columns', chosen: now, options: ['a', 'b', 'c', 'd'], ordered: true, onChange: asked }),
    table: () => {
      window.rows = [{ name: 'alpha' }, { name: 'beta' }, { name: 'gamma' }];
      let changed = () => {};
      const source = {
        fields: [{ id: 'name', name: 'Name', editable: true }],
        count: () => window.rows.length,
        read: (from, to) => window.rows.slice(from, to),
        listen: (heard) => ((changed = heard), () => {}),
        change: (index, field, value) => asked(value).then((why) => why || void ((window.rows[index] = { [field]: value }), changed())),
      };
      return jsx.jsx('div', { style: { height: '220px', display: 'flex' }, children: jsx.jsx(kit.TableView, { label: 'Names', source }) });
    },
  };
  // A table with what an app draws in it, a box in a line under a row and a button in a cell, an app's own keys, and a
  // button after it.
  window.undoKeys?.();
  window.pressed = 0;
  window.ran = [];
  window.shut = 0;
  const inDialog = (part) => jsx.jsx(kit.Dialog, { open: true, label: 'Order', onClose: () => window.shut++, children: part });
  make.fuller = () => {
    const { app } = window.moonglassDemo;
    const undo = ['lamp', 'send'].map((name) => app.commands.add({ id: `test.${name}`, name, run: () => window.ran.push(name) }));
    undo.push(app.keymaps.add({ id: 'test.keys', bindings: [['alt+shift+l', 'lamp'], ['ctrl+enter', 'send']].map(([keys, name]) => ({ keys, command: `test.${name}`, context: 'anywhere', layer: 'own' })) }));
    window.undoKeys = () => undo.forEach((take) => take());
    window.rows = [{ name: 'alpha' }, { name: 'beta' }, { name: 'gamma' }];
    let changed = () => {};
    const source = {
      fields: [{ id: 'name', name: 'Name', editable: true }, { id: 'act', name: 'Act' }],
      count: () => window.rows.length,
      read: (from, to) => window.rows.slice(from, to),
      listen: (heard) => ((changed = heard), () => {}),
      change: (index, field, value) => asked(value).then((why) => why || void ((window.rows[index] = { [field]: value }), changed())),
    };
    const table = jsx.jsx(kit.TableView, {
      label: 'Names',
      source,
      app,
      under: (index) => (index === 2 ? jsx.jsx('input', { class: 'line-box', 'aria-label': 'Note' }) : null),
      cell: (field, _value, _row, index) => (field.id === 'act' ? jsx.jsx('button', { class: 'row-act', onClick: () => window.pressed++, children: `Act ${index}` }) : undefined),
    });
    return jsx.jsxs('div', { children: [jsx.jsx('div', { style: { height: '220px', display: 'flex' }, children: table }), jsx.jsx('button', { class: 'after-table', children: 'After' })] });
  };
  make.dayInDialog = (now) => inDialog(make.day(now));
  make.numberInDialog = (now) => inDialog(make.number(now));
  window.news = (now) => preact.render(make[what](now), stage);
  window.news(value);
}

const box = page.locator('#saved .mg-inspect-control > input, #saved .mg-inspect-lines textarea, #saved .mg-datefield > input');
const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 0)))));
const open = async (kind, value, options) => {
  await page.evaluate(mount, { kind, value, options });
  await frames();
};
const news = async (value) => (await page.evaluate((now) => window.news(now), value), await frames());
const answer = async (nth, why = null) => (await page.evaluate(([n, w]) => window.asks[n]?.done(w), [nth, why]), await frames());
const fail = async (nth, why) => (await page.evaluate(([n, w]) => window.asks[n]?.fail(new Error(w)), [nth, why]), await frames());
const told = () => page.evaluate(() => window.asks.map((one) => one.told));
const words = () => box.inputValue();
const caret = () => box.evaluate((el) => el.selectionStart);
const wrong = async () => (await page.locator('#saved .mg-inspect-wrong').allTextContents())[0] ?? null;
const write = async (text) => {
  await box.focus();
  await box.selectText();
  if (text) await page.keyboard.insertText(text);
  else await page.keyboard.press('Delete');
};
const leave = async () => (await box.evaluate((el) => el.blur()), await frames());

// Each kind of box: what it holds at first (A), two changes (B, C), and letters typed after one of them, left half done.
const kinds = [
  { kind: 'text', name: 'one line', A: 'plan', B: 'plan one', C: 'plan two', more: ' and more', enter: 'Enter' },
  { kind: 'lines', name: 'many lines', A: 'plan', B: 'plan\none', C: 'plan\ntwo', more: '\nand more', enter: 'Control+Enter' },
  { kind: 'date', name: 'a day', A: '2026-12-01', B: '2026-12-24', C: '2026-12-31', half: '2027-01-0', rest: '5', enter: 'Enter' },
];
const save = async (one) => (await page.keyboard.press(one.enter), await frames());
/** Types after what was just saved, with the caret left three from the end; says what the box then holds. */
async function typeOn(one) {
  await box.focus();
  if (one.kind === 'date') {
    await write(one.half);
  } else {
    await box.evaluate((el) => el.setSelectionRange(el.value.length, el.value.length));
    await page.keyboard.insertText(one.more);
    for (let at = 0; at < 3; at++) await page.keyboard.press('ArrowLeft');
  }
  return { words: await words(), caret: await caret() };
}
/** What the letters typed on come to once they are finished. */
async function finish(one) {
  if (one.kind !== 'date') return words();
  await box.evaluate((el) => (el.focus(), el.setSelectionRange(el.value.length, el.value.length)));
  await page.keyboard.insertText(one.rest);
  return words();
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** One case: every place it goes wrong, the first said. */
async function check(name, run) {
  if (only && !name.startsWith(only)) return;
  const wrongs = [];
  const must = (ok, what) => ok || wrongs.push(what);
  errors.length = 0;
  try {
    await run(must);
  } catch (failed) {
    wrongs.push(failed.message.split('\n')[0]);
  }
  must(!errors.length, `an error on the page: ${errors[0]}`);
  said(!wrongs.length, wrongs.length ? `${name}: ${wrongs[0]}${wrongs.length > 1 ? ` (and ${wrongs.length - 1} more)` : ''}` : name);
}
const orders = (list) => (list.length < 2 ? [list] : list.flatMap((first, at) => orders([...list.slice(0, at), ...list.slice(at + 1)]).map((rest) => [first, ...rest])));

try {
  await page.goto(`${address}/?still&tier=flat`);
  await page.waitForFunction(() => window.moonglassParts && window.moonglassDemo?.app);

  for (const one of kinds) {
    await check(`1. ${one.name}: the value back before the answer, Enter saves what was typed since`, async (must) => {
      await open(one.kind, one.A);
      await write(one.B);
      await save(one);
      const typed = await typeOn(one);
      await news(one.B);
      must((await words()) === typed.words, `the box says ${JSON.stringify(await words())}, typed ${JSON.stringify(typed.words)}`);
      must((await caret()) === typed.caret, `the caret is at ${await caret()}, was at ${typed.caret}`);
      const whole = await finish(one);
      await save(one);
      must(same(await told(), [one.B, whole]), `the app was told ${JSON.stringify(await told())}`);
    });
    await check(`1. ${one.name}: the value back before the answer, leaving the box saves what was typed since`, async (must) => {
      await open(one.kind, one.A);
      await write(one.B);
      await save(one);
      await typeOn(one);
      await news(one.B);
      const whole = await finish(one);
      await leave();
      must((await told()).at(-1) === whole && whole.length > 0 && whole !== one.B, `the app was told ${JSON.stringify(await told())}`);
    });

    await check(`2. ${one.name}: two saves under way, every order of two answers and two values`, async (must) => {
      for (const order of orders(['answer B', 'answer C', 'news B', 'news C'])) {
        await open(one.kind, one.A);
        await write(one.B);
        await save(one);
        await write(one.C);
        await save(one);
        const typed = await typeOn(one);
        for (const step of order) {
          if (step === 'answer B') await answer(0);
          if (step === 'answer C') await answer(1);
          if (step === 'news B') await news(one.B);
          if (step === 'news C') await news(one.C);
          if ((await words()) !== typed.words || (await caret()) !== typed.caret || (await wrong())) {
            must(false, `${order.join(', ')}: after ${step} the box says ${JSON.stringify(await words())}`);
            break;
          }
        }
        const whole = await finish(one);
        await save(one);
        must(same(await told(), [one.B, one.C, whole]), `${order.join(', ')}: the app was told ${JSON.stringify(await told())}`);
      }
    });

    for (const [how, steps] of [
      ['the value back, gone again, then the refusal', ['news B', 'news A', 'refuse']],
      ['the value back, the refusal, then gone again', ['news B', 'refuse', 'news A']],
      ['the value back, then onChange throws', ['news B', 'throw', 'news A']],
    ]) {
      await check(`3. ${one.name}: refused, ${how}`, async (must) => {
        await open(one.kind, one.A);
        await write(one.B);
        await save(one);
        const typed = await typeOn(one);
        for (const step of steps) {
          if (step === 'news B') await news(one.B);
          if (step === 'news A') await news(one.A);
          if (step === 'refuse') await answer(0, 'Not allowed.');
          if (step === 'throw') await fail(0, 'Not allowed.');
          must((await words()) === typed.words, `after ${step} the box says ${JSON.stringify(await words())}`);
        }
        must((await wrong()) === 'Not allowed.', `the reason shown is ${JSON.stringify(await wrong())}`);
      });
    }

    await check(`4. ${one.name}: Esc while B is being saved puts back B`, async (must) => {
      await open(one.kind, one.A);
      await write(one.B);
      await save(one);
      await typeOn(one);
      await box.press('Escape');
      await frames();
      must((await words()) === one.B, `the box says ${JSON.stringify(await words())}`);
      await leave();
      must(same(await told(), [one.B]), `the app was told ${JSON.stringify(await told())}`);
    });

    await check(`5. ${one.name}: the old words typed back while B is unanswered are told`, async (must) => {
      await open(one.kind, one.A);
      await write(one.B);
      await save(one);
      await write(one.A);
      await save(one);
      must(same(await told(), [one.B, one.A]), `the app was told ${JSON.stringify(await told())}`);
      for (const step of [() => news(one.B), () => answer(0), () => news(one.A), () => answer(1)]) {
        await step();
        must((await words()) === one.A, `the box says ${JSON.stringify(await words())}`);
      }
    });

    await check(`6. ${one.name}: Enter and then leaving tells the app once`, async (must) => {
      await open(one.kind, one.A);
      await write(one.B);
      await save(one);
      await leave();
      must(same(await told(), [one.B]), `while the answer is out the app was told ${JSON.stringify(await told())}`);
      await box.focus();
      await leave();
      await answer(0);
      await box.focus();
      await leave();
      must(same(await told(), [one.B]), `the app was told ${JSON.stringify(await told())}`);
    });

    await check(`kept. ${one.name}: an undo in the app shows once a change is answered and seen`, async (must) => {
      for (const order of [['answer', 'news'], ['news', 'answer']]) {
        await open(one.kind, one.A);
        await write(one.B);
        await save(one);
        for (const step of order) await (step === 'answer' ? answer(0) : news(one.B));
        await news(one.A);
        must((await words()) === one.A, `${order.join(', ')}: the box says ${JSON.stringify(await words())}`);
      }
    });

    await check(`kept. ${one.name}: an undo shows after a refused change, whether its value came or not`, async (must) => {
      for (const came of [false, true]) {
        await open(one.kind, one.A);
        await write(one.B);
        await save(one);
        if (came) await news(one.B);
        await answer(0, 'Not allowed.');
        if (came) await news(one.A);
        await news(one.B);
        must((await words()) === one.B, `came ${came}: the box says ${JSON.stringify(await words())}`);
        must(!(await wrong()), `came ${came}: somebody else's value keeps the reason`);
      }
    });

    await check(`kept. ${one.name}: another value while a change is under way is written in`, async (must) => {
      await open(one.kind, one.A);
      await write(one.B);
      await save(one);
      await news(one.C);
      must((await words()) === one.C, `the box says ${JSON.stringify(await words())}`);
      await answer(0);
      await news(one.B);
      must((await words()) === one.B, `once answered, the box says ${JSON.stringify(await words())}`);
    });
  }

  // Nothing typed since: the box must come to say what the app holds, though that is a value it sent or the one from before.
  const rests = async (must, value, what) => must((await words()) === value, `${what}: the box says ${JSON.stringify(await words())}, the app holds ${JSON.stringify(value)}`);
  const typed = async (one) => (await typeOn(one)).words;
  const stay = async (must, kept, what) => must((await words()) === kept, `${what}: the letters are ${JSON.stringify(await words())}, typed ${JSON.stringify(kept)}`);

  for (const one of kinds) {
    await check(`8. ${one.name}: another thing opened after the news, with the old value, shows once the answer is in`, async (must) => {
      for (const letters of [false, true]) {
        await open(one.kind, one.A);
        await write(one.B);
        await save(one);
        await news(one.B);
        const kept = letters ? await typed(one) : null;
        await news(one.A);
        await answer(0);
        if (letters) await stay(must, kept, 'letters typed');
        else await rests(must, one.A, 'once answered');
      }
    });

    await check(`9. ${one.name}: B then C, only C told: an undo to A or to B shows`, async (must) => {
      for (const back of [one.A, one.B]) {
        for (const letters of [false, true]) {
          await open(one.kind, one.A);
          await write(one.B);
          await save(one);
          await write(one.C);
          await save(one);
          await answer(0);
          await answer(1);
          await news(one.C);
          const kept = letters ? await typed(one) : null;
          await news(back);
          if (letters) await stay(must, kept, `undo to ${back}`);
          else {
            await rests(must, back, 'after the undo');
            await box.focus();
            await save(one);
            must((await told()).length === 2, `Enter on the value undone to told the app ${JSON.stringify((await told()).at(-1))}`);
          }
        }
      }
    });

    await check(`10. ${one.name}: A to B and back, neither told: B written later shows`, async (must) => {
      for (const letters of [false, true]) {
        await open(one.kind, one.A);
        await write(one.B);
        await save(one);
        await write(one.A);
        await save(one);
        await answer(0);
        await answer(1);
        const kept = letters ? await typed(one) : null;
        await news(one.B);
        if (letters) await stay(must, kept, 'letters typed');
        else await rests(must, one.B, 'after somebody wrote B');
      }
    });

    await check(`11. ${one.name}: refused, then gone back: the words and the reason stay, and Enter sends them again`, async (must) => {
      await open(one.kind, one.A);
      await write(one.B);
      await save(one);
      await news(one.B);
      await answer(0, 'Not allowed.');
      await news(one.A);
      await rests(must, one.B, 'refused');
      must((await wrong()) === 'Not allowed.', `the reason shown is ${JSON.stringify(await wrong())}`);
      await box.focus();
      await save(one);
      if (one.kind !== 'date') must((await told()).at(-1) === one.B && (await told()).length === 2, `the app was told ${JSON.stringify(await told())}`);
    });
  }

  await check('9. a colour dragged, only the last value told: an undo to the colour before the drag shows', async (must) => {
    for (const letters of [false, true]) {
      await open('colour', '#336699');
      await page.locator('#saved .mg-inspect-swatch').focus();
      await page.keyboard.press('Enter');
      const square = page.locator('.mg-colour-square');
      await square.waitFor();
      const at = await square.boundingBox();
      await page.mouse.move(at.x + 10, at.y + at.height / 2);
      await page.mouse.down();
      for (let step = 1; step <= 30; step++) {
        await page.mouse.move(at.x + 10 + (step * (at.width - 20)) / 30, at.y + at.height / 2);
        await frames();
      }
      await page.mouse.up();
      await page.keyboard.press('Enter');
      await frames();
      const sent = await told();
      for (let nth = 0; nth < sent.length; nth++) await answer(nth);
      await news(sent.at(-1));
      if (letters) await write('#12');
      await news('#336699');
      await rests(must, letters ? '#12' : '#336699', letters ? 'letters typed' : 'after the undo');
    }
  });

  // A choice, drawn as a tag (its words in a button) and as the browser's own list (an option that says it has no tone).
  for (const [name, tone] of [['a tag', undefined], ['a plain list', null]]) {
    const options = ['To do', 'Doing', 'Done'].map((value) => ({ value, ...(tone === null ? { tone } : {}) }));
    const tag = page.locator('#saved .mg-inspect-control button').first();
    const list = page.locator('#saved .mg-inspect-control select');
    const says = async () => (tone === null ? list.inputValue() : (await tag.textContent()).trim());
    const pick = async (value) => {
      if (tone === null) await list.selectOption(value);
      else {
        await tag.click();
        await page.locator('[role="option"]', { hasText: value }).click();
      }
      await frames();
    };
    const shows = async (must, value, what) => must((await says()) === value, `${what}: the box says ${await says()}, the app holds ${value}`);
    await check(`8. a choice as ${name}: another thing opened after the news shows at once`, async (must) => {
      await open('choice', 'To do', options);
      await pick('Doing');
      await news('Doing');
      await news('To do');
      await shows(must, 'To do', 'before the answer');
      await answer(0);
      await shows(must, 'To do', 'after the answer');
      await pick('Doing');
      must(same(await told(), ['Doing', 'Doing']), `picked again, the app was told ${JSON.stringify(await told())}`);
    });
    await check(`9. a choice as ${name}: B then C, only C told: an undo to A or to B shows`, async (must) => {
      for (const back of ['To do', 'Doing']) {
        await open('choice', 'To do', options);
        await pick('Doing');
        await pick('Done');
        await answer(0);
        await answer(1);
        await news('Done');
        await news(back);
        await shows(must, back, 'after the undo');
      }
    });
    await check(`10. a choice as ${name}: A to B and back, neither told: B written later shows`, async (must) => {
      await open('choice', 'To do', options);
      await pick('Doing');
      await pick('To do');
      await answer(0);
      await answer(1);
      await news('Doing');
      await shows(must, 'Doing', 'after somebody wrote B');
    });
    await check(`11. a choice as ${name}: refused, the old one is back and the reason stays`, async (must) => {
      for (const came of [false, true]) {
        await open('choice', 'To do', options);
        await pick('Doing');
        if (came) await news('Doing');
        await answer(0, 'Not allowed.');
        if (came) await news('To do');
        await shows(must, 'To do', `came ${came}`);
        must((await wrong()) === 'Not allowed.', `the reason shown is ${JSON.stringify(await wrong())}`);
      }
    });
  }

  await check('1. a day typed: the value back in either order leaves the letters typed since', async (must) => {
    const one = kinds[2];
    await open(one.kind, one.A);
    await write(one.B);
    await save(one);
    const typed = await typeOn(one);
    await answer(0);
    await news(one.B);
    must((await words()) === typed.words, `the box says ${JSON.stringify(await words())}`);
  });

  await check('3. a day typed and refused keeps its letters, and Enter after typing it again sends it', async (must) => {
    await open('date', '2026-12-01');
    await write('24/12/2026');
    await save(kinds[2]);
    await answer(0, 'Not on a holiday.');
    must((await words()) === '24/12/2026', `the box says ${JSON.stringify(await words())}`);
    must((await wrong()) === 'Not on a holiday.', `the reason shown is ${JSON.stringify(await wrong())}`);
    await leave();
    must((await told()).length === 1, `leaving told the app ${JSON.stringify(await told())}`);
    await write('24/12/2026');
    await save(kinds[2]);
    must(same(await told(), ['2026-12-24', '2026-12-24']), `the app was told ${JSON.stringify(await told())}`);
  });

  await check('3. a day chosen in the calendar and refused: the old day is back with the keyboard in the box', async (must) => {
    await open('date', '2026-12-01');
    await page.locator('#saved .mg-field-button').click();
    await page.locator('.mg-calendar [data-at]').waitFor();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await frames();
    await answer(0, 'Not on a holiday.');
    must((await words()).includes('1 ') || (await words()) === '2026-12-01', `the box says ${JSON.stringify(await words())}`);
    await box.focus();
    must((await words()) === '2026-12-01', `the box holds ${JSON.stringify(await words())}`);
    must((await wrong()) === 'Not on a holiday.', `the reason shown is ${JSON.stringify(await wrong())}`);
  });

  await check('2. only the newest change says the reason', async (must) => {
    const one = kinds[0];
    await open(one.kind, one.A);
    await write(one.B);
    await save(one);
    await write(one.C);
    await save(one);
    await answer(1, 'C is taken.');
    await answer(0);
    must((await wrong()) === 'C is taken.', `after the older yes the reason is ${JSON.stringify(await wrong())}`);
    await open(one.kind, one.A);
    await write(one.B);
    await save(one);
    await write(one.C);
    await save(one);
    await answer(0, 'B is taken.');
    must(!(await wrong()), `an older refusal says ${JSON.stringify(await wrong())}`);
  });

  await check('kept. an app that keeps something else than it was sent has it written in', async (must) => {
    await open('text', 'plan');
    await write('plan #fff');
    await save(kinds[0]);
    await news('plan #ffffff');
    must((await words()) === 'plan #ffffff', `the box says ${JSON.stringify(await words())}`);
    await answer(0);
    await news('plan #fff');
    must((await words()) === 'plan #fff', `the words first sent, written again later, do not show: the box says ${JSON.stringify(await words())}`);
  });

  await check('7. a colour dragged, thirty saves under way: the box never goes back to an earlier one', async (must) => {
    await open('colour', '#336699');
    await page.locator('#saved .mg-inspect-swatch').focus();
    await page.keyboard.press('Enter');
    const square = page.locator('.mg-colour-square');
    await square.waitFor();
    const at = await square.boundingBox();
    await page.mouse.move(at.x + 10, at.y + at.height / 2);
    await page.mouse.down();
    for (let step = 1; step <= 30; step++) {
      await page.mouse.move(at.x + 10 + (step * (at.width - 20)) / 30, at.y + at.height / 2);
      await frames();
    }
    await page.mouse.up();
    const sent = await told();
    must(sent.length >= 30, `only ${sent.length} saves`);
    for (let nth = 0; nth < sent.length; nth++) {
      await news(sent[nth]);
      if ((await words()) !== sent.at(-1)) {
        must(false, `at the news of save ${nth + 1} of ${sent.length} the box says ${await words()}, not ${sent.at(-1)}`);
        break;
      }
      await answer(nth);
    }
    must((await words()) === sent.at(-1), `the box says ${await words()}, not ${sent.at(-1)}`);
  });

  // The other boxes that save by themselves (moonglass-383).
  const stage = page.locator('#saved');
  const hold = async (what, value) => {
    await page.evaluate(mountBox, { what, value });
    await frames();
  };
  const type = async (text) => {
    for (const letter of text) {
      await page.keyboard.type(letter);
      await frames();
    }
  };
  const key = async (name) => (await page.keyboard.press(name), await frames());
  const says = async (must, at, value, what) => must((await at.inputValue()) === value, `${what}: the box says ${JSON.stringify(await at.inputValue())}, not ${JSON.stringify(value)}`);
  const toEnd = (at) => at.evaluate((el) => (el.focus(), el.setSelectionRange(el.value.length, el.value.length)));

  // 1. A title written in place, and what a choice means.
  const leaveBox = async (at) => (await at.evaluate((el) => el.blur()), await frames());
  const worded = [
    {
      name: 'a title',
      box: stage.locator('.mg-titlefield-words'),
      open: () => hold('title', 'Plan'),
      // Enter saves it: the box is left.
      save: () => key('Enter'),
      reason: stage.locator('.mg-field-problem'),
    },
    {
      name: 'an option’s About',
      box: stage.locator('.mg-options-means'),
      open: async () => {
        await hold('about', 'Plan');
        await stage.locator('[aria-label="Colour of Open"]').click();
        await frames();
      },
      save: () => leaveBox(stage.locator('.mg-options-means')),
      reason: stage.locator('.mg-options-refused'),
    },
  ];
  for (const one of worded) {
    const begin = async () => {
      await one.open();
      await one.box.fill('Plan one');
      await one.save();
    };
    const on = async () => {
      await toEnd(one.box);
      await type(' and more');
      for (let at = 0; at < 3; at++) await key('ArrowLeft');
    };
    const reason = async (must) => must((await one.reason.allTextContents())[0] === 'Not allowed.', 'no reason is shown');
    await check(`383 1. ${one.name}: B comes back and the letters and the caret stay`, async (must) => {
      await begin();
      await on();
      const at = await one.box.evaluate((el) => el.selectionStart);
      await news('Plan one');
      await says(must, one.box, 'Plan one and more', 'at the news');
      must((await one.box.evaluate((el) => el.selectionStart)) === at, 'the caret moved');
      await answer(0);
      await says(must, one.box, 'Plan one and more', 'once answered');
      await one.save();
      must(same(await told(), ['Plan one', 'Plan one and more']), `the app was told ${JSON.stringify(await told())}`);
    });
    await check(`383 1. ${one.name}: refused, what was typed since stays and the reason is shown`, async (must) => {
      await begin();
      await on();
      await answer(0, 'Not allowed.');
      await says(must, one.box, 'Plan one and more', 'refused');
      await reason(must);
    });
    await check(`383 1. ${one.name}: refused with nothing typed since, the old words are back`, async (must) => {
      await begin();
      await answer(0, 'Not allowed.');
      await says(must, one.box, 'Plan', 'refused');
      await reason(must);
    });
    await check(`383 kept. ${one.name}: somebody else’s words show, and an undo once saved`, async (must) => {
      await begin();
      await answer(0);
      await news('Plan one');
      await news('Plan');
      await says(must, one.box, 'Plan', 'the undo');
      await news('Theirs');
      await says(must, one.box, 'Theirs', 'another’s words');
    });
  }

  // 2. A day and a number, used alone: no answer, the value back a moment later.
  const day = stage.locator('.mg-datefield > input');
  const saveDay = async (text) => {
    await day.selectText();
    await type(text);
    await key('Enter');
  };
  await check('383 2. a day alone: letters typed since its value came back stay', async (must) => {
    await hold('day', '2026-12-01');
    await saveDay('2026-12-24');
    await day.selectText();
    await type('2027-01-0');
    await news('2026-12-24');
    await says(must, day, '2027-01-0', 'at the news');
    await type('5');
    await key('Enter');
    must(same(await told(), ['2026-12-24', '2027-01-05']), `the app was told ${JSON.stringify(await told())}`);
  });
  await check('383 2. a day alone: the old day typed back before the new one came is told', async (must) => {
    await hold('day', '2026-12-01');
    await saveDay('2026-12-24');
    await saveDay('2026-12-01');
    must(same(await told(), ['2026-12-24', '2026-12-01']), `the app was told ${JSON.stringify(await told())}`);
  });
  await check('383 2. a day alone: an outside day is written in, and Reset empties the box at once', async (must) => {
    await hold('day', '2026-12-01');
    await saveDay('2026-12-24');
    await news('2026-12-24');
    await news('2026-12-03');
    await says(must, day, '2026-12-03', 'another day');
    await news(null);
    await says(must, day, '', 'reset');
  });
  const number = stage.locator('.mg-numberbox-input');
  const saveNumber = async (text) => {
    await number.selectText();
    await type(text);
    await key('Enter');
  };
  await check('383 2. a number alone: digits typed since its value came back stay', async (must) => {
    await hold('number', 5);
    await saveNumber('12');
    await type('3');
    await news(12);
    await says(must, number, '123', 'at the news');
    await key('Enter');
    must(same(await told(), [12, 123]), `the app was told ${JSON.stringify(await told())}`);
  });
  await check('383 2. a number alone: stepped twice, the first value back leaves the second', async (must) => {
    await hold('number', 5);
    await number.focus();
    await key('ArrowUp');
    await key('ArrowUp');
    await news(6);
    await says(must, number, '7', 'at the first news');
    await news(7);
    await says(must, number, '7', 'at the second');
    await news(5);
    await says(must, number, '5', 'an undo');
  });
  await check('383 2. a number alone: the old number typed back before the new one came is told', async (must) => {
    await hold('number', 5);
    await saveNumber('12');
    await saveNumber('5');
    must(same(await told(), [12, 5]), `the app was told ${JSON.stringify(await told())}`);
  });
  await check('383 2. a number alone: an outside number is written in, and Reset empties the box at once', async (must) => {
    await hold('number', 5);
    await saveNumber('12');
    await news(12);
    await news(40);
    await says(must, number, '40', 'another number');
    await news(null);
    await says(must, number, '', 'reset');
  });

  // 3. A colour written by hand, with an app that answers at once.
  for (const [name, what, at] of [
    ['a colour field', 'colour', stage.locator('.mg-colourfield > input')],
    ['a swatch’s written colour', 'swatch', page.locator('.mg-swatch-head input')],
  ]) {
    const begin = async () => {
      await hold(what, '#336699');
      if (what === 'swatch') {
        await stage.locator('.mg-swatch').dblclick();
        await at.waitFor();
        await frames();
      }
      await at.click();
      await at.selectText();
    };
    await check(`383 3. ${name}: #ffd88a typed letter by letter stays as typed`, async (must) => {
      await begin();
      await type('#ffd88a');
      await says(must, at, '#ffd88a', 'typed');
      must((await told()).at(-1) === '#ffd88a', `the app was told ${JSON.stringify(await told())}`);
    });
    await check(`383 kept. ${name}: another’s colour while the box has the keyboard is written in`, async (must) => {
      await begin();
      await type('#ffd');
      await news('#112233');
      await says(must, at, '#112233', 'another colour');
    });
  }
  await check('383 3. a colour field: leaving writes a short colour out in full', async (must) => {
    const at = stage.locator('.mg-colourfield > input');
    await hold('colour', '#336699');
    await at.selectText();
    await type('#ffd');
    await leaveBox(at);
    await says(must, at, '#ffffdd', 'left');
  });

  // 4. Tags, and a list of things chosen in order: a second choice before the first comes back.
  const chips = () => stage.locator('.mg-tag, .mg-pillbox-tag').allTextContents().then((all) => all.map((one) => one.replace('×', '').trim()));
  const shows = async (must, list, what) => must(same(await chips(), list), `${what}: the box shows ${JSON.stringify(await chips())}, not ${JSON.stringify(list)}`);
  const offer = async (name) => (await page.getByRole('option', { name, exact: true }).click(), await frames());
  for (const [name, what] of [['tags', 'tags'], ['a list in order', 'pills']]) {
    const begin = async () => {
      await hold(what, ['a']);
      await stage.locator('input').click();
      await frames();
    };
    await check(`383 4. ${name}: two chosen before the first comes back are both told`, async (must) => {
      await begin();
      await offer('b');
      await offer('c');
      must(same((await told()).at(-1), ['a', 'b', 'c']), `the second told the app ${JSON.stringify((await told()).at(-1))}`);
      await news(['a', 'b']);
      await shows(must, ['a', 'b', 'c'], 'at the first news');
      await answer(0);
      await news(['a', 'b', 'c']);
      await answer(1);
      await shows(must, ['a', 'b', 'c'], 'at the end');
      await news(['a']);
      await shows(must, ['a'], 'an undo');
    });
    await check(`383 4. ${name}: the first refused, the second stays`, async (must) => {
      await begin();
      await offer('b');
      await offer('c');
      await answer(0, 'Not b.');
      await shows(must, ['a', 'b', 'c'], 'while the second is out');
      await answer(1);
      await news(['a', 'c']);
      await shows(must, ['a', 'c'], 'at the end');
    });
    await check(`383 4. ${name}: a choice refused alone is taken back`, async (must) => {
      await begin();
      await offer('b');
      await answer(0, 'Not b.');
      await shows(must, ['a'], 'refused');
    });
    await check(`383 kept. ${name}: another’s list is shown at once`, async (must) => {
      await begin();
      await offer('b');
      await news(['d']);
      await shows(must, ['d'], 'another list');
    });
  }
  await check('383 4. a list in order: one moved and one let go meanwhile are kept', async (must) => {
    await hold('pills', ['a', 'b']);
    await stage.locator('input').click();
    await frames();
    await offer('c');
    // The mark is on c, just pressed.
    await key('Alt+ArrowUp');
    await key('Backspace');
    const last = (await told()).at(-1);
    await news(['a', 'b', 'c']);
    await shows(must, last, 'at the first news');
    must((await told()).length === 3 && last.length === 2 && last.includes('c'), `the app was told ${JSON.stringify(await told())}`);
  });

  // 5. A table's cell: letters typed while it is being saved.
  const cell = stage.locator('.mg-cell-input');
  const rows = () => page.evaluate(() => window.rows.map((row) => row.name));
  const writeCell = async () => {
    await hold('table', null);
    await stage.locator('.mg-row [role="gridcell"]').first().dblclick();
    await frames();
    await cell.selectText();
    await type('One');
  };
  const holdsRows = async (must, list) => must(same(await rows(), list), `the rows are ${JSON.stringify(await rows())}`);
  const cellSays = async (must, value, what) => {
    const now = (await cell.count()) ? await cell.inputValue() : null;
    must(now === value, `${what}: the open cell says ${JSON.stringify(now)}, not ${JSON.stringify(value)}`);
  };
  await check('383 5. a cell: letters typed while it saves go into the next cell, in order', async (must) => {
    await writeCell();
    await key('Enter');
    await type('Twx');
    await key('Backspace');
    await type('o');
    await cellSays(must, 'One', 'while saving');
    await answer(0);
    await cellSays(must, 'Two', 'once saved');
    await key('Enter');
    await answer(1);
    await holdsRows(must, ['One', 'Two', 'gamma']);
  });
  await check('383 5. a cell: Enter among the letters that wait saves the next cell too', async (must) => {
    await writeCell();
    await key('Enter');
    await type('Two');
    await key('Enter');
    await type('Three');
    await answer(0);
    await answer(1);
    await cellSays(must, 'Three', 'the third cell');
    await key('Enter');
    await answer(2);
    await holdsRows(must, ['One', 'Two', 'Three']);
  });
  await check('383 5. a cell: refused, it stays open with the reason and the letters are typed into it', async (must) => {
    await writeCell();
    await key('Enter');
    await type(' two');
    await cellSays(must, 'One', 'while saving');
    await answer(0, 'Taken.');
    await cellSays(must, 'One two', 'refused');
    must((await stage.textContent()).includes('Taken.'), 'no reason is shown');
  });
  await check('383 5. a cell: Esc while it saves drops what waits', async (must) => {
    await writeCell();
    await key('Enter');
    await type('Two');
    await key('Escape');
    await answer(0);
    must((await cell.count()) === 0, 'a cell is open');
    await holdsRows(must, ['One', 'beta', 'gamma']);
  });

  // 6. What is pressed elsewhere in a table while a cell is saved is not the table's.
  const writeFuller = async () => {
    await hold('fuller', null);
    await stage.locator('.mg-row [role="gridcell"]').first().dblclick();
    await frames();
    await cell.selectText();
    await type('One');
  };
  await check('383 6. a table: a box of the app’s in it, gone to while a cell is saved, gets all that is typed', async (must) => {
    await writeFuller();
    const line = stage.locator('.line-box');
    await line.click();
    await frames();
    await type('note');
    await says(must, line, 'note', 'while saving');
    await answer(0);
    await says(must, line, 'note', 'once saved');
    must((await cell.count()) === 0, 'a cell is open');
    await holdsRows(must, ['One', 'beta', 'gamma']);
  });
  await check('383 6. a table: a button in a row is pressed by Enter at once while a cell is saved', async (must) => {
    await writeFuller();
    await stage.locator('.row-act').nth(1).focus();
    await frames();
    await key('Enter');
    must((await page.evaluate(() => window.pressed)) === 1, 'the button was not pressed at once');
    await answer(0);
    must((await page.evaluate(() => window.pressed)) === 1, 'the button was pressed again');
    must((await cell.count()) === 0, 'a cell is open');
  });
  await check('383 7. a table: an app’s shortcuts run at once while a cell is saved, and write nothing', async (must) => {
    await writeFuller();
    await key('Enter');
    await key('Alt+Shift+L');
    await key('Control+Enter');
    const ran = () => page.evaluate(() => window.ran);
    must(same(await ran(), ['lamp', 'send']), `at once, the app ran ${JSON.stringify(await ran())}`);
    await answer(0);
    must(same(await ran(), ['lamp', 'send']), `once saved, the app had run ${JSON.stringify(await ran())}`);
    must((await cell.count()) === 0, 'a cell is open');
  });
  await check('383 8. a table: a save never answered lets Tab leave after Esc', async (must) => {
    await writeFuller();
    await key('Enter');
    await type('Two');
    await key('Escape');
    // Past the table's own buttons, to what stands after it.
    for (let at = 0; at < 12; at++) {
      if (await page.evaluate(() => document.activeElement.matches('.after-table'))) break;
      await key('Tab');
    }
    must(await page.evaluate(() => document.activeElement.matches('.after-table')), 'the keyboard did not leave the table');
  });

  // 9. Esc in a day and a number used alone, in a dialog whose app keeps the old value.
  const alone = [
    { name: 'a day', what: 'dayInDialog', A: '2026-12-01', B: '2026-12-24', half: '2027-01-0', box: page.locator('#saved .mg-datefield > input, [role="dialog"] .mg-datefield > input').first() },
    { name: 'a number', what: 'numberInDialog', A: 4, B: '17', half: '176', box: page.locator('[role="dialog"] .mg-numberbox-input') },
  ];
  const closed = () => page.evaluate(() => window.shut);
  for (const one of alone) {
    const put = async (text) => {
      await one.box.selectText();
      await type(text);
    };
    const refused = async () => {
      await hold(one.what, one.A);
      await put(one.B);
      await key('Enter');
    };
    const escTo = async (must, value, what) => {
      await key('Escape');
      await says(must, one.box, String(value), what);
      must((await closed()) === 0, `${what}: the dialog was closed`);
    };
    const escCloses = async (must) => {
      await key('Escape');
      must((await closed()) === 1, 'the next Esc does not close the dialog');
    };
    await check(`383 9. ${one.name} alone: Esc puts back what the app holds, and the next closes the dialog`, async (must) => {
      await refused();
      await escTo(must, one.A, 'Esc');
      await escCloses(must);
    });
    await check(`383 9. ${one.name} alone: with more typed, Esc puts back what was sent, then what the app holds`, async (must) => {
      await refused();
      await put(one.half);
      await escTo(must, one.B, 'the first Esc');
      await escTo(must, one.A, 'the second Esc');
      await escCloses(must);
    });
    await check(`383 9. ${one.name} alone: the news that comes after Esc is written in`, async (must) => {
      await refused();
      await escTo(must, one.A, 'Esc');
      await news(typeof one.A === 'number' ? Number(one.B) : one.B);
      await says(must, one.box, String(one.B), 'the news');
    });
  }
} finally {
  await browser.close();
}
process.exit(end('savedwhile'));
