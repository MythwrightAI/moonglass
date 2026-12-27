// Somebody else writes the field one is typing in (moonglass-384): an Inspector and a TitleField told which thing they show,
// against an app that answers by hand and a second writer. Typed letters stay and the box says what the other wrote; Enter
// or leaving keeps one's own, Esc takes theirs; and another thing opened in the same place takes nothing over.
//
//   node test/othersaved.mjs [address] [only]   the address defaults to http://127.0.0.1:7791 (./serve first);
//                                               --shots writes the line under a one-line box, dark and light

import { mkdirSync } from 'node:fs';
import { launch, reporter } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const only = process.argv.slice(2).filter((one) => !one.startsWith('--'))[1];
const shots = process.argv.includes('--shots');
const { said, end } = reporter();
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 780, height: 620 } });
page.setDefaultTimeout(4000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));

/**
 * `what`: an Inspector of one field, a TitleField, or a TagBox or PillBox with a key of the thing. `window.news(value, thing)`
 * is what the app says; `window.asks` what it was told, each with the thing open as it was asked.
 */
function mount({ what, kind, value, thing, suffix, dialog, plain, width, look = 'details' }) {
  const { kit, jsx, preact } = window.moonglassParts;
  const stage = document.getElementById('saved') ?? document.body.appendChild(document.createElement('div'));
  stage.id = 'saved';
  stage.style.cssText = 'position:fixed;left:0;top:0;width:460px;height:260px;z-index:60;background:var(--mg-panel-solid);color:var(--mg-text);padding:16px';
  preact.render(null, stage);
  window.asks = [];
  window.typed = [];
  window.shut = 0;
  window.thing = thing;
  const asked = (told, of) => new Promise((done, fail) => window.asks.push({ told, of, open: window.thing, done, fail }));
  const make = (now, of) => {
    const named = plain ? {} : { thing: of };
    if (what === 'title') return jsx.jsx(kit.TitleField, { label: 'Plan', value: now, ...named, onDone: (told) => asked(told, of) });
    if (what === 'tagbox') return jsx.jsx(kit.TagBox, { label: 'Plan', tags: now, all: ['a', 'b', 'c', 'd'], onTyped: (one) => window.typed.push(one?.words ?? null), onChange: (told) => asked(told, of) }, of);
    if (what === 'pills') return jsx.jsx(kit.PillBox, { label: 'Plan', chosen: now, options: ['a', 'b', 'c', 'd'], onTyped: (one) => window.typed.push(one?.words ?? null), onChange: (told) => asked(told, of) }, of);
    const field =
      kind === 'tags'
        ? { id: 'plan', label: 'Plan', kind, value: now, offers: ['a', 'b', 'c', 'd'], onChange: (told) => asked(told, of) }
        : { id: 'plan', label: 'Plan', kind, value: now, suffix, options: kind === 'choice' ? ['a', 'b', 'c'].map((one) => ({ value: one })) : undefined };
    return jsx.jsx(kit.Inspector, { look, today: '2026-12-27', ...named, parts: [{ fields: [field] }], onChange: (_id, told) => asked(told, of) });
  };
  window.news = (now, of = window.thing) => {
    window.thing = of;
    const part = make(now, of);
    const held = width ? jsx.jsx('div', { id: 'narrow', style: { width: `${width}px` }, children: part }) : part;
    preact.render(dialog ? jsx.jsx(kit.Dialog, { open: true, label: 'Order', onClose: () => window.shut++, children: held }) : held, stage);
  };
  window.news(value, thing);
}

const box = page.locator('#saved .mg-inspect-control > input, #saved .mg-inspect-lines textarea, #saved .mg-datefield > input, #saved .mg-titlefield-words, #saved .mg-tagbox-input, #saved .mg-pillbox-input').first();
const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 0)))));
const open = async (one, more = {}) => {
  await page.evaluate(mount, { what: one.what ?? 'inspector', kind: one.kind, value: one.A, thing: 'first', suffix: one.suffix, ...more });
  await frames();
};
const news = async (value, thing) => (await page.evaluate(([now, of]) => window.news(now, of ?? undefined), [value, thing ?? null]), await frames());
const answer = async (nth, why = null) => (await page.evaluate(([n, w]) => window.asks[n]?.done(w), [nth, why]), await frames());
const told = () => page.evaluate(() => window.asks.map((one) => one.told));
const asks = () => page.evaluate(() => window.asks.map((one) => [one.told, one.of, one.open]));
const words = () => box.inputValue();
const caret = () => box.evaluate((el) => el.selectionStart);
const wrong = async () => (await page.locator('#saved :is(.mg-inspect-wrong, .mg-field-problem)').allTextContents())[0] ?? null;
const line = async () => (await page.locator('#saved .mg-theirs').allTextContents()).join('') || null;
const write = async (text) => {
  await box.focus();
  await box.selectText();
  if (text) await page.keyboard.insertText(text);
  else await page.keyboard.press('Delete');
  await frames();
};
const leave = async () => (await box.evaluate((el) => el.blur()), await frames());
const press = async (key) => (await page.keyboard.press(key), await frames());

// Each kind of box: what it holds (A), a change of one's own (B), somebody else's (X, Y), and letters typed.
const kinds = [
  { kind: 'text', name: 'one line', A: 'plan', B: 'plan one', X: 'theirs', Y: 'theirs again', C: 'mine', enter: 'Enter' },
  { kind: 'lines', name: 'many lines', A: 'plan', B: 'plan\none', X: 'their\nwords', Y: 'their words', C: 'my\nwords', enter: 'Control+Enter', saysX: 'their…' },
  { kind: 'text', name: 'a number with a suffix', suffix: '%', A: '10', B: '20', X: '30', Y: '31', C: '45', enter: 'Enter' },
  { kind: 'colour', name: 'a colour', A: '#112233', B: '#223344', X: '#abcdef', Y: '#fedcba', C: 'tomato', enter: 'Enter' },
  { kind: 'date', name: 'a day', A: '2026-12-01', B: '2026-12-24', X: '2026-12-30', Y: '2026-12-31', C: '2027-01-05', enter: 'Enter' },
  { what: 'title', name: 'a title', A: 'plan', B: 'plan one', X: 'theirs', Y: 'theirs again', C: 'mine', enter: 'Enter' },
];
const sayOf = (one, value) => `Changed to “${value === one.X && one.saysX ? one.saysX : value}” meanwhile. ${one.enter === 'Enter' ? 'Enter' : 'Ctrl+Enter'} keeps yours, Esc takes theirs.`;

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

try {
  await page.goto(`${address}/?still&tier=flat`);
  await page.waitForFunction(() => window.moonglassParts && window.moonglassDemo?.app);

  for (const one of kinds) {
    for (const under of [false, true]) {
      const name = `1. ${one.name}${under ? ', a save under way' : ''}`;
      /** Opens the box, saves B first where a save is to be under way, and types C. Gives what the app was told before. */
      const typing = async (more) => {
        await open(one, more);
        if (under) {
          await write(one.B);
          await press(one.enter);
        }
        await write(one.C);
        return under ? [one.B] : [];
      };
      await check(`${name}: somebody else's value leaves the letters, and the box says it`, async (must) => {
        await typing();
        const at = await caret();
        await news(one.X);
        must((await words()) === one.C, `the box says ${JSON.stringify(await words())}`);
        must((await caret()) === at, `the caret is at ${await caret()}, was at ${at}`);
        must((await line()) === sayOf(one, one.X), `the line says ${JSON.stringify(await line())}`);
        const told_ = await box.evaluate((el) => {
          const note = document.getElementById(el.getAttribute('aria-describedby') ?? '');
          return note && [note.getAttribute('role'), note.textContent];
        });
        must(told_?.[0] === 'status' && told_[1] === sayOf(one, one.X), `the box is described by ${JSON.stringify(told_)}`);
        await news(one.Y);
        must((await line()) === sayOf(one, one.Y), `changed again, the line says ${JSON.stringify(await line())}`);
        await news(one.C);
        must((await line()) === null, `they wrote what is typed, the line says ${JSON.stringify(await line())}`);
      });
      await check(`${name}: they put it back, and the line goes`, async (must) => {
        await typing();
        const was = under ? one.B : one.A;
        if (under) await news(one.B);
        await news(one.X);
        await news(was);
        must((await line()) === null, `the line says ${JSON.stringify(await line())}`);
        must((await words()) === one.C, `the box says ${JSON.stringify(await words())}`);
      });
      for (const [how, keep] of [['Enter', () => press(one.enter)], ['leaving', leave]]) {
        await check(`${name}: ${how} keeps one's own`, async (must) => {
          const before = await typing();
          await news(one.X);
          await keep();
          must(same(await told(), [...before, one.C]), `the app was told ${JSON.stringify(await told())}`);
          must((await line()) === null, `the line says ${JSON.stringify(await line())}`);
        });
        await check(`${name}: ${how} keeps the words the app held before`, async (must) => {
          const before = await typing();
          await news(one.X);
          const was = under ? one.B : one.A;
          await write(was);
          await keep();
          must(same(await told(), [...before, was]), `the app was told ${JSON.stringify(await told())}`);
        });
      }
      await check(`${name}: Esc takes theirs, and leaving then sends nothing`, async (must) => {
        const before = await typing();
        await news(one.X);
        await box.focus();
        await press('Escape');
        must((await words()) === one.X, `the box says ${JSON.stringify(await words())}`);
        must((await line()) === null, `the line says ${JSON.stringify(await line())}`);
        await leave();
        must(same(await told(), before), `the app was told ${JSON.stringify(await told())}`);
      });
      await check(`${name}: with nothing typed their value is written in at once`, async (must) => {
        await open(one);
        if (under) {
          await write(one.B);
          await press(one.enter);
        }
        await news(one.X);
        must((await words()) === one.X, `the box says ${JSON.stringify(await words())}`);
        must((await line()) === null, `the line says ${JSON.stringify(await line())}`);
        await leave();
        must(same(await told(), under ? [one.B] : []), `the app was told ${JSON.stringify(await told())}`);
        if (!under) return;
        // Its own value, coming after theirs, is still the box's own.
        await news(one.B);
        must((await words()) === one.B && (await line()) === null, `with its own back the box says ${JSON.stringify(await words())}, the line ${JSON.stringify(await line())}`);
      });
    }
    await check(`1. ${one.name}: one's own value coming late makes no line`, async (must) => {
      await open(one);
      await write(one.B);
      await press(one.enter);
      await write(one.C);
      await news(one.X);
      await news(one.B);
      must((await line()) === null, `the line says ${JSON.stringify(await line())}`);
      must((await words()) === one.C, `the box says ${JSON.stringify(await words())}`);
    });
    await check(`1. ${one.name}: a refusal shown goes as the line comes, and one of words sent over theirs takes its place`, async (must) => {
      await open(one);
      await write(one.B);
      await press(one.enter);
      await write(one.C);
      await answer(0, 'Not that.');
      await box.focus();
      await news(one.X);
      must((await wrong()) === null, `the reason still shows: ${await wrong()}`);
      must((await line()) === sayOf(one, one.X), `the line says ${JSON.stringify(await line())}`);
      await press(one.enter);
      await answer(1, 'Nor that.');
      must((await wrong()) === 'Nor that.', `the reason is ${JSON.stringify(await wrong())}`);
      must((await line()) === null, `the line says ${JSON.stringify(await line())}`);
      // A refused day goes back to what was typed for it.
      must((await words()) === one.C, `the box says ${JSON.stringify(await words())}`);
      await box.focus();
      await press('Escape');
      must((await words()) === one.X, `after Esc the box says ${JSON.stringify(await words())}`);
    });
  }

  await check('1. composing: the letters composed stay when somebody else writes', async (must) => {
    await open(kinds[0]);
    await box.focus();
    await box.selectText();
    const client = await page.context().newCDPSession(page);
    await client.send('Input.imeSetComposition', { text: 'かな', selectionStart: 2, selectionEnd: 2 });
    await frames();
    await news('theirs');
    must((await words()) === 'かな', `the box says ${JSON.stringify(await words())}`);
    await client.send('Input.insertText', { text: 'かな' });
    await frames();
    must((await words()) === 'かな' && (await line()) === sayOf(kinds[0], 'theirs'), `the box says ${JSON.stringify(await words())}, the line ${JSON.stringify(await line())}`);
  });
  await check('1. a value over 60 letters is cut short, and an emptied one said so', async (must) => {
    await open(kinds[0]);
    await write('mine');
    await news('x'.repeat(61));
    must((await line())?.startsWith(`Changed to “${'x'.repeat(60)}…”`), `the line says ${JSON.stringify(await line())}`);
    await news('');
    must((await line()) === 'Emptied meanwhile. Enter keeps yours, Esc takes theirs.', `the line says ${JSON.stringify(await line())}`);
  });
  await check('1. a choice and tags are written in at once', async (must) => {
    await open({ kind: 'choice', A: 'a' });
    await page.locator('#saved [role="combobox"]').focus();
    await news('b');
    must((await page.locator('#saved [data-value]').getAttribute('data-value')) === 'b' && (await line()) === null, 'the choice is not theirs');
    await open({ kind: 'tags', A: ['a'] });
    await box.focus();
    await news(['b']);
    must(same(await page.locator('#saved .mg-tag').allTextContents(), ['b']) && (await line()) === null, 'the tags are not theirs');
  });
  await check('1. in a dialog, Esc with the line there stays with the box', async (must) => {
    for (const one of [kinds[0], kinds[1], kinds[4], kinds[5]]) {
      await open(one, { dialog: true });
      await write(one.C);
      await news(one.X);
      await box.focus();
      await press('Escape');
      must((await page.evaluate(() => window.shut)) === 0, `${one.name}: the dialog closed`);
      must((await words()) === one.X, `${one.name}: the box says ${JSON.stringify(await words())}`);
    }
  });
  await check('1. an app that says no thing has their words written over the letters, as before', async (must) => {
    for (const one of [kinds[0], kinds[5]]) {
      await open(one, { plain: true });
      await write(one.C);
      await news(one.X);
      must((await words()) === one.X && (await line()) === null, `${one.name}: the box says ${JSON.stringify(await words())}`);
    }
  });

  // Another thing opened in the same place, holding the same value.
  for (const one of [kinds[0], kinds[1], kinds[4], kinds[5]]) {
    await check(`2. ${one.name}: another thing drops the letters, and sends them nowhere`, async (must) => {
      await open(one);
      await write(one.C);
      await news(one.A, 'second');
      must((await words()) === one.A, `the box says ${JSON.stringify(await words())}`);
      must(await box.evaluate((el) => el === document.activeElement), 'the keyboard is not in the second thing’s box');
      await leave();
      must(same(await asks(), []), `the app was asked ${JSON.stringify(await asks())}`);
      await write(one.B);
      await press(one.enter);
      must(same(await asks(), [[one.B, 'second', 'second']]), `the app was asked ${JSON.stringify(await asks())}`);
    });
    await check(`2. ${one.name}: a save under way and its late refusal change nothing in the second thing`, async (must) => {
      await open(one);
      await write(one.B);
      await press(one.enter);
      await write(one.C);
      await news(one.X);
      await news(one.A, 'second');
      must((await words()) === one.A && (await line()) === null, `the box says ${JSON.stringify(await words())}, the line ${JSON.stringify(await line())}`);
      await answer(0, 'Not allowed.');
      must((await words()) === one.A && (await wrong()) === null, `after the refusal the box says ${JSON.stringify(await words())}, and ${await wrong()}`);
      await box.focus();
      await press('Escape');
      must((await words()) === one.A, `after Esc the box says ${JSON.stringify(await words())}`);
      await leave();
      must(same((await asks()).map((each) => each[1]), ['first']), `the app was asked ${JSON.stringify(await asks())}`);
    });
  }
  await check('2. a day: an open calendar is put away with its thing', async (must) => {
    await open(kinds[4]);
    await page.locator('#saved .mg-field-button').click();
    await frames();
    await news(kinds[4].A, 'second');
    must((await page.locator('#saved .mg-calendar').count()) === 0, 'the calendar is still open');
  });
  await check('2. tags: a tag added to one thing is not in the next with the same tags, nor written into it', async (must) => {
    await open({ kind: 'tags', A: ['a'] });
    await write('b');
    await press('Enter');
    await write('half');
    await news(['a'], 'second');
    must(same(await page.locator('#saved .mg-tag').allTextContents(), ['a']), `the box shows ${await page.locator('#saved .mg-tag').allTextContents()}`);
    must((await words()) === '', `the box's words are ${JSON.stringify(await words())}`);
    await answer(0, 'Not allowed.');
    must((await wrong()) === null, `the second thing says ${await wrong()}`);
    await write('c');
    await press('Enter');
    must(same((await asks()).at(-1), [['a', 'c'], 'second', 'second']), `the app was asked ${JSON.stringify(await asks())}`);
  });
  for (const what of ['tagbox', 'pills']) {
    await check(`3. ${what} with a key of the thing shows the next thing's own, and tells nothing typed for the last`, async (must) => {
      await open({ what, A: ['a'] });
      await write('b');
      await press('Enter');
      await write('half');
      await news(['a'], 'second');
      const shown = await page.locator('#saved :is(.mg-tag, .mg-pillbox-tag)').allTextContents();
      must(shown.length === 1 && shown[0].startsWith('a'), `the box shows ${JSON.stringify(shown)}`);
      must((await words()) === '', `the box's words are ${JSON.stringify(await words())}`);
      must((await page.evaluate(() => window.typed.at(-1))) === null, `the app still holds typed words`);
      await write('c');
      await press('Enter');
      must(same((await asks()).at(-1), [['a', 'c'], 'second', 'second']), `the app was asked ${JSON.stringify(await asks())}`);
    });
  }

  await check('1. a value the app writes its own way after a save is not told as somebody else’s', async (must) => {
    await open({ kind: 'text', A: '1' });
    await write('07');
    await press('Enter');
    await answer(0);
    await news('7');
    must((await words()) === '7' && (await line()) === null, `the box says ${JSON.stringify(await words())}, the line ${JSON.stringify(await line())}`);
  });

  const day = kinds[4];
  for (const [typed, theirs] of [['30/12/2026', '2026-12-30'], ['today', '2026-12-27']]) {
    for (const [how, keep] of [['Enter', () => press('Enter')], ['leaving', leave]]) {
      await check(`5. a day typed as ${typed}, the day they saved: ${how} takes the line away and sends nothing`, async (must) => {
        await open(day);
        await write(typed);
        await news(theirs);
        await keep();
        must((await line()) === null, `the line says ${JSON.stringify(await line())}`);
        must((await words()) === theirs, `the box says ${JSON.stringify(await words())}`);
        must(same(await told(), []), `the app was told ${JSON.stringify(await told())}`);
      });
    }
  }
  await check('6. a day with its calendar open: the first Esc closes it, the second takes theirs', async (must) => {
    const calendar = page.locator('#saved .mg-calendar');
    await open(day);
    await page.locator('#saved .mg-field-button').click();
    await frames();
    await box.click();
    must((await calendar.count()) === 1, 'the press into the box closed the calendar');
    await write(day.C);
    await news(day.X);
    await press('Escape');
    await calendar.waitFor({ state: 'detached', timeout: 3000 }).catch(() => {});
    must((await calendar.count()) === 0, 'the calendar is still open');
    must((await words()) === day.C, `the box says ${JSON.stringify(await words())}`);
    must((await line()) === sayOf(day, day.X), `the line says ${JSON.stringify(await line())}`);
    await press('Escape');
    must((await words()) === day.X, `after the second Esc the box says ${JSON.stringify(await words())}`);
    must((await line()) === null, `the line says ${JSON.stringify(await line())}`);
    await leave();
    must(same(await told(), []), `the app was told ${JSON.stringify(await told())}`);
  });
  const link = `https://example.com/${'a'.repeat(40)}`;
  for (const [name, one, more] of [['an Inspector', kinds[0], {}], ['an Inspector of a design tool', kinds[0], { look: 'inspector' }], ['a TitleField', kinds[5], {}]]) {
    await check(`7. ${name} 260 px wide: a link of 60 letters breaks in the line`, async (must) => {
      await open(one, { width: 260, ...more });
      await write('mine');
      await news(link);
      const wide = await page.locator('#narrow').evaluate((el) => [el, ...el.querySelectorAll('*:not(input)')].filter((each) => each.clientWidth && each.scrollWidth > each.clientWidth + 1).map((each) => `${each.className || each.id} holds ${each.scrollWidth} px in ${each.clientWidth}`));
      must(wide.length === 0, wide.join(', '));
    });
  }
  // How an app keeps the letters as it opens another thing itself, as by a key: it leaves the box first.
  for (const one of [kinds[0], kinds[1], kinds[4], kinds[5]]) {
    await check(`8. ${one.name}: the box left by the app before another thing tells the first the letters once`, async (must) => {
      await open(one);
      await write(one.C);
      await page.evaluate((value) => (document.activeElement.blur(), window.news(value, 'second')), one.A);
      await frames();
      must(same(await asks(), [[one.C, 'first', 'first']]), `the app was asked ${JSON.stringify(await asks())}`);
      must((await words()) === one.A, `the box says ${JSON.stringify(await words())}`);
    });
  }

  await check('4. the simulation’s one run: a run begun again writes its values in', async (must) => {
    await page.goto(`${address}/templates/?t=simulation&keep=0`);
    const seed = page.locator('[data-sim-params] [data-field="seed"] input');
    await seed.waitFor();
    await seed.focus();
    await seed.fill('007');
    await seed.press('Enter');
    await frames();
    must((await seed.inputValue()) === '7' && (await line()) === null, `a seed written 007 shows ${await seed.inputValue()}, the line ${await line()}`);
    await seed.evaluate((el) => el.blur());
    await page.keyboard.press('n');
    await frames();
    must((await seed.inputValue()) === '8', `another seed shows ${await seed.inputValue()}`);
  });

  if (shots) {
    mkdirSync('test/out', { recursive: true });
    for (const look of ['dark', 'light']) {
      await page.evaluate((which) => localStorage.setItem('moonglass.look.appearance', which), look);
      await page.goto(`${address}/?still&tier=flat`);
      await page.waitForFunction(() => window.moonglassParts && window.moonglassDemo?.app);
      await open(kinds[0]);
      await write('Ship it on Friday');
      await news('Ship it on Monday');
      await page.locator('#saved').screenshot({ path: `test/out/othersaved-${look}.png` });
    }
  }
} finally {
  await browser.close();
}
process.exit(end('othersaved'));
