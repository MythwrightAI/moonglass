// What `test/dockkept.mjs` asks of a panel put away and shown again in a narrow window (moonglass-415, decision 0221):
// the browser's undo goes on in it, and its drawer, once open, is on the page shut, hidden and inert. That check runs
// these, on its own page and with its own helpers.

const BOXES = { textarea: '#text', contenteditable: '#marks > div:first-child' };
const words = (page, selector) => page.evaluate((selector) => { const one = document.querySelector(`.case ${selector}`); return one ? (one.value ?? one.textContent) : 'gone'; }, selector);
/** The keyboard in the box round `selector`, the caret and what is scrolled left as they are. */
const backIn = (page, selector) => page.evaluate((selector) => document.querySelector(`.case ${selector}`).closest('[contenteditable], textarea').focus({ preventScroll: true }), selector);
/** The keyboard in a box, its caret in the first line. */
const caretIn = (page, selector) =>
  page.evaluate((selector) => {
    const one = document.querySelector(`.case ${selector}`);
    (one.closest('[contenteditable]') ?? one).focus({ preventScroll: true });
    if (one.value === undefined) getSelection().collapse(one.firstChild, one.firstChild.length);
    else one.setSelectionRange(5, 5);
  }, selector);
const times = async (page, keys, n = 6) => {
  for (let at = 0; at < n; at++) await page.keyboard.press(keys);
};

export function undoCases({ said, open, still, app, call, mark, AWAY, NARROW, WIDE_PAGE }) {
  /** A page at 390 px with the box's panel shown over the middle. */
  async function overMiddle(options = {}) {
    const page = await open(options);
    await page.setViewportSize(NARROW);
    await page.waitForSelector('.case [data-away]');
    await app(page, 'openView', 'box');
    await page.waitForSelector('.case .mg-part-over[data-presence="shown"] #text');
    await still(page);
    return page;
  }

  /** Ctrl+Z and Ctrl+Shift+Z in a panel put away and shown again, by each way there is at 390 px. */
  async function undoKept() {
    const ways = Object.entries(AWAY).filter(([, way]) => way.from === 390);
    for (const [kind, selector] of Object.entries(BOXES)) {
      for (const [company, arrange] of [
        ['alone', async () => {}],
        ['with a second view in its group', async (page) => { await call(page, 'tab', 'extra'); await app(page, 'openView', 'box'); }],
        ['in a drawer of two groups', async (page) => { await call(page, 'beside', 'extra', 'bottom'); }],
      ]) {
        for (const [name, way] of ways) {
          const page = await overMiddle();
          const title = `${kind} ${company}, ${name}`;
          try {
            await arrange(page);
            await still(page);
            const was = await words(page, selector);
            await caretIn(page, selector);
            await page.keyboard.type('zebra');
            const typed = await words(page, selector);
            const wrong = [];
            for (let round = 1; round <= 3; round++) {
              // Esc is heard by the panel that has the keyboard.
              await backIn(page, selector);
              await way.hide(page);
              await still(page);
              if (await page.evaluate(() => document.querySelector('.case #text')?.getClientRects().length > 0)) wrong.push('it stayed in sight');
              await way.show(page);
              await page.waitForSelector('.case .mg-part-over[data-presence="shown"] #text');
              await still(page);
              await backIn(page, selector);
              await times(page, 'Control+z');
              const undone = await words(page, selector);
              await times(page, 'Control+Shift+z');
              const redone = await words(page, selector);
              if (undone !== was || redone !== typed) wrong.push(`round ${round}: undone ${JSON.stringify(undone.slice(0, 20))}, redone ${JSON.stringify(redone.slice(0, 20))}`);
            }
            said(!wrong.length, `${title}: Ctrl+Z takes the words back and Ctrl+Shift+Z puts them there again, three times over${wrong.length ? ` (${wrong.join('; ')})` : ''}`);
          } catch (error) {
            said(false, `${title}: ${error.message.split('\n')[0]}`);
          }
          await page.close();
        }
      }
    }

    // A box of the middle written in meanwhile: what Ctrl+Z then does is the browser's, as with two boxes side by side.
    for (const [kind, selector] of Object.entries(BOXES)) {
      const found = {};
      for (const where of ['side by side', 'put away']) {
        const page = where === 'put away' ? await overMiddle() : await open();
        const was = await words(page, selector);
        await caretIn(page, selector);
        await page.keyboard.type('zebra');
        if (where === 'put away') {
          await app(page, 'openView', 'mid');
          await still(page);
        }
        await page.locator('.case [data-view="mid"] input').click();
        await page.keyboard.type('middle');
        if (where === 'put away') {
          await app(page, 'openView', 'box');
          await page.waitForSelector('.case .mg-part-over[data-presence="shown"] #text');
          await still(page);
        }
        await caretIn(page, selector);
        const steps = [];
        for (let n = 0; n < 3; n++) {
          await page.keyboard.press('Control+z');
          steps.push(`box ${(await words(page, selector)) === was ? 'as before' : 'with the words'}, middle ${JSON.stringify(await page.locator('.case [data-view="mid"] input').inputValue())}`);
        }
        found[where] = steps.join(' | ');
        await page.close();
      }
      const alike = found['put away'] === found['side by side'];
      said(alike, `${kind}, a box of the middle written in meanwhile: Ctrl+Z does as with the two side by side (${found['put away']}${alike ? '' : `; side by side ${found['side by side']}`})`);
    }
  }

  /** What a drawer that has been open is while shut, and as the dock changes round it. */
  async function shutDrawer() {
    const over = (page) =>
      page.evaluate(() => {
        const one = document.querySelector('.case .mg-part-over');
        return one ? `${one.hidden ? 'hidden' : 'seen'}${one.inert ? ' inert' : ''}${one.querySelector('#text') ? ' with the box' : ''}` : 'none';
      });
    for (const [how, options] of [['full', {}], ['flat', { tier: 'flat' }], ['with motion off', { motion: 'calm' }], ['without moveBefore', { move: false }]]) {
      const page = await open(options);
      await page.setViewportSize(NARROW);
      await page.waitForSelector('.case [data-away]');
      await still(page);
      const never = await over(page);
      await mark(page);
      await still(page);
      await page.evaluate(() => {
        window.group = document.querySelector('.case #text').closest('.mg-group');
        window.moved = 0;
        new MutationObserver((all) => {
          for (const one of all) for (const node of [...one.addedNodes, ...one.removedNodes]) if (node === window.group || node.contains(window.group)) window.moved++;
        }).observe(document.querySelector('.case .mg-workbench'), { childList: true, subtree: true });
      });
      await mark(page);
      await still(page);
      const shut = await over(page);
      await mark(page);
      await still(page);
      const found = await page.evaluate(() => ({ same: window.group === document.querySelector('.case #text').closest('.mg-group'), moved: window.moved }));
      said(never === 'none' && shut === 'hidden inert with the box' && found.same && found.moved === 0, `${how}: nothing of a drawer never opened is on the page; shut, it stays hidden and inert, and its group is not moved as it shuts and opens (${never}; ${shut}; ${JSON.stringify(found)})`);
      await page.close();
    }

    const page = await overMiddle();
    await page.evaluate(() => (window.group = document.querySelector('.case #text').closest('.mg-group')));
    const same = () => page.evaluate(() => window.group === document.querySelector('.case #text')?.closest('.mg-group') && window.group.getClientRects().length > 0);
    const shut = async () => {
      await app(page, 'showAway', null);
      await still(page);
    };
    const show = async () => {
      await app(page, 'openView', 'box');
      await page.waitForSelector('.case .mg-part-over[data-presence="shown"] #text').catch(() => {});
      await still(page);
    };

    await app(page, 'showAway', null);
    await page.waitForTimeout(60);
    const way = await page.evaluate(() => document.querySelector('.case .mg-part-over')?.dataset.presence);
    await app(page, 'openView', 'box');
    await still(page);
    said(way === 'leaving' && (await same()), `opened again on its way out, it turns round with the same panel (${way})`);

    const widthOf = () => page.locator('.case .mg-part-over').evaluate((one) => one.offsetWidth);
    const first = await widthOf();
    await page.locator('.case .mg-part-over > .mg-viewdrawer-edge').focus();
    // It stands at the left, at its widest here: the arrows make it narrower.
    for (let n = 0; n < 3; n++) await page.keyboard.press('ArrowLeft');
    await still(page);
    const changed = await widthOf();
    await shut();
    await show();
    said(changed !== first && (await same()) && (await widthOf()) === changed, `its width changed, then shut and opened, is as it was left (${first} then ${changed} px)`);

    await shut();
    await call(page, 'tab', 'extra');
    await still(page);
    await app(page, 'openView', 'extra');
    await still(page);
    const opened = await page.evaluate(() => Boolean(document.querySelector('.case .mg-part-over:not([hidden]) [data-view="extra"] input')?.getClientRects().length));
    await shut();
    await call(page, 'shut', 'extra');
    await still(page);
    const closed = await page.evaluate(() => !document.querySelector('.case [data-view="extra"]'));
    await show();
    said(opened && closed && (await same()), `a view opened in it while shut is seen, and one closed is taken down, the box's panel the same (${opened}, ${closed})`);

    // A dock drawn by itself inside the panel hears of its own app only, and has to be whole as the panel is shown again.
    await call(page, 'tab', 'within');
    await app(page, 'openView', 'within');
    await still(page);
    const inner = () => page.evaluate(() => ['in-a', 'in-b'].map((id) => (document.querySelector(`.case [data-view="${id}"] input`)?.getClientRects().length ? 'seen' : 'hidden')).join(' '));
    const before = await inner();
    await shut();
    await page.evaluate(() => window.within.app.openView('in-b'));
    await still(page);
    await app(page, 'openView', 'within');
    await still(page);
    const after = await inner();
    said(before === 'seen hidden' && after === 'hidden seen', `a dock inside the panel, changed while the drawer is shut, shows its view as it opens again (${before}; ${after})`);
    await call(page, 'shut', 'within');
    await show();

    for (const when of ['open', 'shut']) {
      if (when === 'shut') await shut();
      await page.setViewportSize(WIDE_PAGE);
      await still(page);
      const wide = await page.evaluate(() => ({ over: Boolean(document.querySelector('.case .mg-part-over')), groups: document.querySelectorAll('.case section.mg-group[data-group]:not([data-away])').length, resting: document.querySelector('.case .mg-resting').childElementCount }));
      const there = await same();
      await page.setViewportSize(NARROW);
      await still(page);
      const narrow = await over(page);
      await show();
      said(!wide.over && there && wide.groups === 3 && wide.resting === 0 && narrow === 'none' && (await same()), `narrow to wide and back with the drawer ${when}: the panel is the same and seen, and the drawer is gone until opened (${JSON.stringify(wide)}; then ${narrow})`);
    }
    await page.close();
  }

  return async () => {
    await undoKept();
    await shutDrawer();
  };
}
