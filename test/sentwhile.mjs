// Writing on while a message is being sent (moonglass-389): a Composer, cleared at once or not, and the box of a reply,
// whose app's answers are let go by hand. What is typed meanwhile is kept, taken or refused; the keyboard stays where it
// was taken; and a part that puts its box away once what it held is taken keeps one that has been written in since.
//
//   node test/sentwhile.mjs [address] [only]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { launch, reporter } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const only = process.argv.slice(2).filter((one) => !one.startsWith('--'))[1];
const { said, end } = reporter();
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 760 } });
page.setDefaultTimeout(4000);
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));

/** Puts one part on a stage of its own, beside a box that is none of its. `asks` is what the app was told, to answer by hand. */
function mount(what) {
  const { kit, jsx, preact } = window.moonglassParts;
  const stage = document.getElementById('sent') ?? document.body.appendChild(document.createElement('div'));
  stage.id = 'sent';
  stage.style.cssText = 'position:fixed;left:0;top:0;width:900px;height:700px;overflow:auto;z-index:60;background:var(--mg-panel-solid);color:var(--mg-text);padding:16px';
  preact.render(null, stage);
  window.asks = [];
  const asked = (told) => new Promise((done, fail) => window.asks.push({ told, done, fail }));
  let part;
  if (what === 'plain' || what === 'clear') part = jsx.jsx(kit.Composer, { label: 'Message', clearAtOnce: what === 'clear', onSend: ({ text, files }) => asked({ text, files: files.map((one) => one.name) }) });
  if (what === 'reply') {
    const replies = ['Ada', 'Bo'].map((who, at) => ({ seq: at + 1, parent: null, who, at: 0, body: `From ${who}` }));
    window.files = [];
    part = jsx.jsx(kit.Replies, { replies, onReply: (words, to) => asked({ text: words, to }), onFile: () => new Promise((done) => window.files.push(done)) });
  }
  if (what === 'pins') {
    const pins = [{ id: 'one', number: 1, x: 0.8, y: 0.2, resolved: false, thread: [{ who: 'person', text: 'Here' }] }];
    part = jsx.jsx(kit.Pins, { pins, active: true, onCreate: (_spot, sent) => asked(sent.text), onReply: (_id, sent) => asked(sent.text), onResolve: () => {}, children: jsx.jsx('div', { style: { width: '600px', height: '360px' } }) });
  }
  if (what === 'comments') {
    const source = { threads: () => [], start: (_anchor, words) => asked(words), reply: (_thread, words) => asked(words), resolve: () => ({ ok: true }) };
    part = jsx.jsx(kit.CommentedText, { label: 'Spec', text: 'The line is painted blue on Monday.', source, people: [], me: 'Ada' });
  }
  preact.render(jsx.jsxs('div', { children: [part, jsx.jsx('input', { id: 'other', 'aria-label': 'Another box' })] }), stage);
}

const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, 0)))));
const open = async (what) => (await page.evaluate(mount, what), await frames());
const answer = async (nth, how) => (await page.evaluate(([n, value]) => window.asks[n]?.done(value), [nth, how]), await frames());
const fail = async (nth, why) => (await page.evaluate(([n, w]) => window.asks[n]?.fail(new Error(w)), [nth, why]), await frames());
const told = () => page.evaluate(() => window.asks.map((one) => one.told));
const key = async (press) => (await page.keyboard.press(press), await frames());
const type = async (words) => (await page.keyboard.type(words), await frames());
/** Where the keyboard is, by the name of what has it. */
const at = () => page.evaluate(() => (document.activeElement === document.body ? 'nowhere' : document.activeElement.getAttribute('aria-label') || document.activeElement.textContent));
const holds = (box) => box.evaluate((el) => ({ text: el.value, start: el.selectionStart, end: el.selectionEnd }));
const chips = () => page.locator('#sent .mg-composer-chip-name').allTextContents();
const alert = async () => (await page.locator('#sent [role="alert"]').allTextContents())[0] ?? null;
const other = page.locator('#sent #other');
const give = async (name) => (await page.locator('#sent input[type="file"]').setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(name) }), await frames());

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const is = (must, got, wanted, what) => must(same(got, wanted), `${what} is ${JSON.stringify(got)}, not ${JSON.stringify(wanted)}`);
/** Text and caret, `back` from the end. */
const caretBack = (text, back = 0) => ({ text, start: text.length - back, end: text.length - back });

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

const boxes = [
  { what: 'plain', name: 'Composer', label: 'Message', send: 'Enter', taken: true, refusal: 'Not now.' },
  { what: 'clear', name: 'Composer, cleared at once', label: 'Message', send: 'Enter', taken: true, refusal: 'Not now.' },
  { what: 'reply', name: 'ReplyBox', label: 'Reply to the page', send: 'Control+Enter', taken: null, refusal: 'Not now.' },
];

try {
  await page.goto(`${address}/?still&tier=flat`);
  await page.waitForFunction(() => window.moonglassParts && window.moonglassDemo?.app);

  for (const one of boxes) {
    const box = page.locator(`#sent textarea[aria-label="${one.label}"]`);
    const clear = one.what === 'clear';
    /** Sends "hello"; the keyboard stays in the box. */
    const sent = async () => {
      await open(one.what);
      await box.click();
      await type('hello');
      await key(one.send);
    };
    const taken = () => answer(0, one.taken);
    const refused = () => answer(0, one.refusal);

    await check(`1. ${one.name}: taken with nothing typed since, the box is emptied and keeps the keyboard`, async (must) => {
      await sent();
      await taken();
      is(must, (await holds(box)).text, '', 'the box');
      // A reply's button is disabled while it sends; the box had the keyboard all along.
      is(must, await at(), one.label, 'the keyboard');
    });

    await check(`2. ${one.name}: typed on, then taken: what was typed since is kept, the caret in its place`, async (must) => {
      await sent();
      await type(' and more');
      for (let n = 0; n < 3; n++) await key('ArrowLeft');
      await taken();
      is(must, await holds(box), caretBack(clear ? ' and more' : 'and more', 3), 'the box');
      is(must, await at(), one.label, 'the keyboard');
    });

    await check(`3. ${one.name}: typed on, then refused: nothing is lost and the sentence is said`, async (must) => {
      await sent();
      await type(' and more');
      for (let n = 0; n < 3; n++) await key('ArrowLeft');
      await refused();
      is(must, await holds(box), caretBack(clear ? 'hello\n and more' : 'hello and more', 3), 'the box');
      is(must, await alert(), one.refusal, 'the alert');
      is(must, await at(), one.label, 'the keyboard');
    });

    await check(`4. ${one.name}: refused with nothing typed since, the words are there as before`, async (must) => {
      await sent();
      await refused();
      is(must, await holds(box), caretBack('hello'), 'the box');
    });

    await check(`5. ${one.name}: the words changed in the middle, then taken: the box is left as it is`, async (must) => {
      await sent();
      if (clear) await type('newer');
      await box.evaluate((el) => el.setSelectionRange(2, 2));
      await type('XX');
      const before = await holds(box);
      await taken();
      is(must, await holds(box), before, 'the box');
    });

    await check(`6. ${one.name}: gone to another box, then taken: every letter lands there`, async (must) => {
      await sent();
      await other.click();
      await type('over ');
      await taken();
      await type('there');
      is(must, await other.inputValue(), 'over there', 'the other box');
      is(must, await at(), 'Another box', 'the keyboard');
    });

    await check(`7. ${one.name}: gone to another box, then refused: every letter lands there, and why is said`, async (must) => {
      await sent();
      await other.click();
      await type('over ');
      await refused();
      await type('there');
      is(must, await other.inputValue(), 'over there', 'the other box');
      is(must, await alert(), one.refusal, 'the alert');
    });

    await check(`8. ${one.name}: a refusal and a letter in one frame keep both`, async (must) => {
      await sent();
      await page.evaluate(
        ([label, why]) => {
          const area = document.querySelector(`#sent textarea[aria-label="${label}"]`);
          window.asks[0].done(why);
          area.setRangeText('!', area.value.length, area.value.length, 'end');
          area.dispatchEvent(new InputEvent('input', { bubbles: true }));
        },
        [one.label, one.refusal],
      );
      await frames();
      is(must, (await holds(box)).text, clear ? 'hello\n!' : 'hello!', 'the box');
    });

    for (const [how, answered, wanted] of [
      ['taken', taken, clear ? ' 日本' : '日本'],
      ['refused', refused, clear ? 'hello\n 日本' : 'hello 日本'],
    ]) {
      await check(`9. ${one.name}: a word being put together as it is ${how} is not cut off`, async (must) => {
        await sent();
        await type(' ');
        const ime = await page.context().newCDPSession(page);
        await ime.send('Input.imeSetComposition', { text: 'にほん', selectionStart: 3, selectionEnd: 3 });
        await answered();
        const during = (await holds(box)).text;
        must(during === (clear ? ' にほん' : 'hello にほん'), `while it is put together the box is ${JSON.stringify(during)}`);
        await ime.send('Input.insertText', { text: '日本' });
        await frames();
        await frames();
        is(must, (await holds(box)).text, wanted, 'the box');
        await ime.detach();
      });
    }
  }

  for (const one of boxes.slice(0, 2)) {
    const clear = one.what === 'clear';
    const sent = async () => {
      await open(one.what);
      await give('sent.txt');
      await page.locator('#sent textarea').click();
      await type('hello');
      await key('Enter');
      await give('newer.txt');
    };
    await check(`10. ${one.name}: a file added meanwhile stays once the message is taken`, async (must) => {
      await sent();
      await answer(0, true);
      is(must, await chips(), ['newer.txt'], 'the files');
    });
    await check(`11. ${one.name}: refused, its files come back before the one added since`, async (must) => {
      await sent();
      await answer(0, 'Not now.');
      is(must, await chips(), ['sent.txt', 'newer.txt'], 'the files');
      is(must, (await holds(page.locator('#sent textarea'))).text, 'hello', clear ? 'the words put back' : 'the words');
    });
  }

  for (const one of boxes) {
    await check(`12. ${one.name}: a dialog opened meanwhile keeps the keyboard out of the box`, async (must) => {
      await open(one.what);
      await page.locator(`#sent textarea[aria-label="${one.label}"]`).click();
      await type('hello');
      await key(one.send);
      await page.evaluate(() => {
        const { kit, jsx, preact } = window.moonglassParts;
        const over = document.body.appendChild(document.createElement('div'));
        over.id = 'over';
        preact.render(jsx.jsx(kit.Dialog, { open: true, label: 'Order', onClose: () => {}, children: jsx.jsx('button', { children: 'Inside' }) }), over);
      });
      await frames();
      await page.evaluate(() => document.activeElement.blur());
      await answer(0, one.refusal);
      const where = await page.evaluate(() => document.activeElement.tagName);
      must(where !== 'TEXTAREA', 'the box took the keyboard from under the dialog');
      await page.evaluate(() => {
        const over = document.getElementById('over');
        window.moonglassParts.preact.render(null, over);
        over.remove();
      });
    });
  }

  for (const one of boxes.slice(0, 2)) {
    await check(`13. ${one.name}: with the keyboard nowhere, the answer gives it back to the box`, async (must) => {
      await open(one.what);
      await page.locator('#sent textarea').click();
      await type('hello');
      await key('Enter');
      await page.evaluate(() => document.activeElement.blur());
      await answer(0, true);
      is(must, await at(), 'Message', 'the keyboard');
    });
  }

  const post = page.locator('#sent textarea[aria-label="Reply to the page"]');
  await check('14. ReplyBox: a promise thrown out is said, the words are kept and it sends again', async (must) => {
    await open('reply');
    await post.click();
    await type('hello');
    await key('Control+Enter');
    await fail(0, 'The server is away.');
    is(must, await alert(), 'The server is away.', 'the alert');
    is(must, (await holds(post)).text, 'hello', 'the box');
    await key('Control+Enter');
    is(must, (await told()).length, 2, 'the number of sends');
  });

  const under = page.locator('#sent textarea[aria-label="Reply to Ada"]');
  const replying = async (who = 'Ada') => {
    await page.locator(`#sent [data-reply="${who === 'Ada' ? 1 : 2}"] [data-act="reply"]`).click();
    await frames();
  };
  const sentUnder = async () => {
    await open('reply');
    await replying();
    await type('yes');
    await key('Control+Enter');
  };
  await check('15. Replies: a reply taken puts its box away and gives the keyboard to what was answered', async (must) => {
    await sentUnder();
    await answer(0, null);
    is(must, await under.count(), 0, 'the number of boxes');
    must((await at()).startsWith('Ada,'), `the keyboard is at ${await at()}`);
  });
  await check('16. Replies: a box written in since its reply was sent is kept', async (must) => {
    await sentUnder();
    await type(' and no');
    await answer(0, null);
    is(must, await under.count(), 1, 'the number of boxes');
    is(must, (await holds(under)).text, 'and no', 'the box');
    is(must, await at(), 'Reply to Ada', 'the keyboard');
  });
  await check('17. Replies: taken after the person has gone elsewhere, the keyboard stays there', async (must) => {
    await sentUnder();
    await other.click();
    await answer(0, null);
    is(must, await under.count(), 0, 'the number of boxes');
    is(must, await at(), 'Another box', 'the keyboard');
  });
  await check('18. Replies: taken after another reply was begun, that box and its letters stay', async (must) => {
    await sentUnder();
    await replying('Bo');
    await type('mine');
    await answer(0, null);
    const bo = page.locator('#sent textarea[aria-label="Reply to Bo"]');
    is(must, await bo.count(), 1, 'the number of boxes');
    is(must, (await holds(bo)).text, 'mine', 'the box');
    is(must, await at(), 'Reply to Bo', 'the keyboard');
  });

  // A phone's keyboard: the word being typed is left uncommitted, and Send is pressed without that ending it, so by script.
  for (const one of boxes) {
    const box = page.locator(`#sent textarea[aria-label="${one.label}"]`);
    const button = page.locator(one.what === 'reply' ? '#sent .mg-reply-box button[type="submit"]' : '#sent .mg-composer-send').first();
    const clear = one.what === 'clear';
    let ime;
    const compose = async (words) => (await ime.send('Input.imeSetComposition', { text: words, selectionStart: words.length, selectionEnd: words.length }), await frames());
    const press = async () => (await button.evaluate((el) => el.click()), await frames());
    const busy = async () => (await button.getAttribute('aria-busy')) !== null;
    const texts = async () => (await told()).map((each) => each.text);
    const phone = async (name, run) =>
      check(name, async (must) => {
        await open(one.what);
        await box.click();
        ime = await page.context().newCDPSession(page);
        try {
          await run(must);
        } finally {
          await ime.detach();
        }
      });

    await phone(`24. ${one.name}: a word still being put together, sent and taken: the box is empty and Send not busy`, async (must) => {
      await compose('hello');
      await press();
      await answer(0, one.taken);
      is(must, (await holds(box)).text, '', 'the box');
      is(must, await busy(), false, 'Send busy');
    });

    await phone(`25. ${one.name}: taken while the next word is being put together, Send is not busy and sends it`, async (must) => {
      await type('one');
      await key(one.send);
      await compose('two');
      await answer(0, one.taken);
      is(must, await busy(), false, 'Send busy');
      await press();
      is(must, await texts(), ['one', 'two'], 'what was sent');
    });

    await phone(`26. ${one.name}: refused while the sent word is still being put together: said, and Send can be pressed again`, async (must) => {
      await compose('hello');
      await press();
      await answer(0, one.refusal);
      is(must, await alert(), one.refusal, 'the alert');
      is(must, await busy(), false, 'Send busy');
      is(must, (await holds(box)).text, 'hello', 'the box');
      await press();
      is(must, await texts(), ['hello', 'hello'], 'what was sent');
    });

    await phone(`27. ${one.name}: taken, then Send pressed while a word is put together: what was typed since is sent once`, async (must) => {
      await type('hello');
      await key(one.send);
      await type(' ');
      await compose('world');
      await answer(0, one.taken);
      is(must, await busy(), false, 'Send busy');
      is(must, (await holds(box)).text, clear ? ' world' : 'hello world', 'the box before the press');
      await press();
      is(must, await texts(), ['hello', 'world'], 'what was sent');
      await answer(1, one.taken);
      is(must, (await holds(box)).text, '', 'the box');
      is(must, await texts(), ['hello', 'world'], 'what was sent in the end');
    });

    await phone(`28. ${one.name}: nothing left once the waiting change is made, nothing is sent`, async (must) => {
      await type('hello');
      await key(one.send);
      await compose(' ');
      await answer(0, one.taken);
      await press();
      is(must, await texts(), ['hello'], 'what was sent');
      is(must, (await holds(box)).text.trim(), '', 'the box');
    });

    if (clear) {
      await phone(`29. ${one.name}: refused while a new word is put together, Send puts the words back and sends nothing`, async (must) => {
        await type('hello');
        await key(one.send);
        await compose('new');
        await answer(0, one.refusal);
        is(must, await alert(), one.refusal, 'the alert');
        is(must, await busy(), false, 'Send busy');
        is(must, (await holds(box)).text, 'new', 'the box before the press');
        await press();
        is(must, (await holds(box)).text, 'hello\nnew', 'the box');
        is(must, await texts(), ['hello'], 'what was sent');
      });
    }
  }

  const fileAnswered = async () => (await page.evaluate(() => window.files[0]({ write: 'attachment:1' })), await frames(), await frames());
  const posting = async () => {
    await open('reply');
    await post.click();
    await type('see');
    await give('late.txt');
    await post.click();
  };
  await check('30. ReplyBox: a file answered after the person has gone elsewhere leaves the keyboard there', async (must) => {
    await posting();
    await other.click();
    await type('over ');
    await fileAnswered();
    await type('there');
    is(must, await other.inputValue(), 'over there', 'the other box');
    is(must, await at(), 'Another box', 'the keyboard');
    is(must, (await holds(post)).text, 'see attachment:1 ', 'the reply');
  });
  await check('31. ReplyBox: a file answered while the person stayed leaves the keyboard in the reply', async (must) => {
    await posting();
    await fileAnswered();
    await type('!');
    is(must, (await holds(post)).text, 'see attachment:1 !', 'the reply');
    is(must, await at(), 'Reply to the page', 'the keyboard');
  });

  const pin = page.locator('#sent .mg-pin-dialog textarea');
  const place = async (x, y) => (await page.mouse.click(x, y), await frames(), await frames());
  const pinned = async () => {
    await open('pins');
    await place(120, 120);
    await type('move this');
    await key('Enter');
  };
  await check('19. Pins: a new pin kept closes its box', async (must) => {
    await pinned();
    await answer(0, true);
    await frames();
    is(must, await page.locator('#sent .mg-pin-dialog:not([inert])').count(), 0, 'the number of boxes');
  });
  await check('20. Pins: a new pin’s box written in since is kept', async (must) => {
    await pinned();
    await type(' left');
    await answer(0, true);
    is(must, await page.locator('#sent .mg-pin-dialog:not([inert])').count(), 1, 'the number of boxes');
    is(must, (await holds(pin)).text, 'left', 'the box');
  });
  await check('21. Pins: kept after another pin was opened, that one stays with its letters', async (must) => {
    await pinned();
    await page.locator('#sent .mg-pin[data-pin="one"]').click();
    await frames();
    await pin.click();
    await type('mine');
    await answer(0, true);
    is(must, await page.locator('#sent .mg-pin-dialog:not([inert])').count(), 1, 'the number of boxes');
    is(must, (await holds(pin)).text, 'mine', 'the box');
  });

  const draft = page.locator('#sent [data-thread="new"] textarea');
  const commented = async () => {
    await open('comments');
    await page.evaluate(() => {
      const words = document.querySelector('#sent .mg-commented-text');
      words.focus();
      getSelection().setBaseAndExtent(words.firstChild, 4, words.firstChild, 8);
    });
    await page.keyboard.press('Control+Alt+m');
    await frames();
    await draft.click();
    await type('which one?');
    await key('Enter');
  };
  await check('22. Comments: a new comment taken closes its draft', async (must) => {
    await commented();
    await answer(0, { ok: true });
    is(must, await draft.count(), 0, 'the number of drafts');
  });
  await check('23. Comments: a draft written in since is kept', async (must) => {
    await commented();
    await type('The long one');
    await answer(0, { ok: true });
    is(must, await draft.count(), 1, 'the number of drafts');
    is(must, (await holds(draft)).text, 'The long one', 'the box');
  });
} finally {
  await browser.close();
}
process.exit(end('sentwhile'));
