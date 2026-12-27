// A thing's details written in while the change before is still being saved (moonglass-382): an Inspector whose app's answers
// and news are let go by hand, one by one, in every order. What is typed stays until the person saves it or puts it back, for
// one line, many lines and a day; a colour dragged never goes back to an earlier one; and what somebody else writes, an undo or
// another thing opened still shows.
//
//   node test/savedwhile.mjs [address] [only]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter } from '../src/check/browser.mjs';

const address = process.argv[2] ?? 'http://127.0.0.1:7791';
const only = process.argv[3];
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
} finally {
  await browser.close();
}
process.exit(end('savedwhile'));
