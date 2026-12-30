// A tour shows what it points at (moonglass-427, decision 0229), part of `test/tour.mjs`: on a page of its own
// (`tourpanelscase.tsx`), played by `TourPlayer` over a frame of no origin with the page's side written in
// (`withTourScript`), and by the page over itself. A target in a folded panel, behind a tab never opened, in a closed view,
// in a panel a narrow window has put away, in a closed section and far down a list; one nowhere; one open already; what
// a press opens; a drag's end; a wait; an older page; places; a page with no app.

import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { moving } from './movingpng.mjs';
import { TEMPLATE_WORD, WORD } from './tourwords.mjs';
import { olderSide } from './tourolder.mjs';
import { withTourScript } from '../src/core/tourbridge.ts';

export async function panelCases({ browser, said }) {
  const bundle = await build({ entryPoints: ['test/tourpanelscase.tsx'], bundle: true, write: false, jsx: 'automatic', jsxImportSource: 'preact' });
  const code = bundle.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  const css = readFileSync('dist/demo.css', 'utf8');

  /** The page under the tour, as its host is handed it. */
  const pageOf = ({ side = 'global', places = false, word = WORD, older = false }) => {
    const html = `<!doctype html><html data-theme="grid-iron" data-tier="full"><head><style>${css}</style></head><body><script>${code}</script><script>app(${JSON.stringify({ side, places })})</script>${older ? olderSide(word) : ''}</body></html>`;
    return withTourScript(html, word);
  };

  /** A tour of `steps` over the page, at its first step; `own` has the page tour itself. */
  async function play(steps, { own = false, width = 1200, ...how } = {}) {
    const page = await browser.newPage({ viewport: { width, height: 720 }, colorScheme: 'dark' });
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));    await page.setContent('<!doctype html><html data-theme="grid-iron" data-tier="full"><body></body></html>');
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    let frame;
    if (own) {
      await page.evaluate((how) => window.app(how), how);
      await page.evaluate((steps) => window.host(null, steps), steps);
      frame = page.mainFrame();
    } else {
      await page.evaluate(([html, steps]) => window.host(html, steps), [pageOf(how), steps]);
      frame = await (await page.$('#framed')).contentFrame();
    }
    await frame.waitForSelector('#list');
    await page.evaluate(() => new Promise((done) => setTimeout(done, 100)));
    const layout = () => frame.evaluate(() => JSON.stringify([window.theApp.dock, window.theApp.shownAway, location.hash]));
    const before = await layout();
    await page.evaluate((word) => window.start(word), how.word ?? WORD);
    const settledAt = (n) =>
      page.waitForFunction((n) => {
        const tour = document.querySelector('.mg-tour');
        return tour?.dataset.tourStep === String(n) && tour.dataset.tourSettled === String(n) && Boolean(tour.querySelector('.mg-tour-card')?.contains(document.activeElement));
      }, n, { timeout: 20000 });
    const problem = () => page.evaluate(() => document.querySelector('.mg-tour-problem')?.textContent ?? null);
    const opened = () => frame.evaluate(() => window.opened.slice());
    /** Null where the light is on `selector`, which can be seen; else what is wrong. */
    const wrong = async (selector) => {
      // The light glides to where it goes.
      await page.waitForFunction(() => [...document.querySelectorAll('.mg-tour-light')].every((one) => one.getAnimations().length === 0));
      const lit = await page.evaluate(() => {
        const one = document.querySelector('.mg-tour-light')?.getBoundingClientRect();
        return one ? { x: one.left + 4, y: one.top + 4 } : null;
      });
      const there = await frame.evaluate((selector) => {
        const one = document.querySelector(selector);
        if (!one) return { gone: true };
        const r = one.getBoundingClientRect();
        const top = document.elementFromPoint(r.left + Math.min(8, r.width / 2), r.top + r.height / 2);
        return { x: r.left, y: r.top, seen: r.width > 0 && one.checkVisibility({ visibilityProperty: true }) && (top === null || one.contains(top) || Boolean(top.closest('.mg-tour'))) };
      }, selector);
      const why = await problem();
      if (why) return why;
      if (!there.seen) return `${selector} cannot be seen`;
      if (!lit || Math.abs(lit.x - there.x) > 1 || Math.abs(lit.y - there.y) > 1) return `the light is at ${JSON.stringify(lit)}, ${selector} at ${there.x}, ${there.y}`;
      return null;
    };
    return { page, frame, errors, settledAt, problem, opened, wrong, layout, before };
  }

  const shows = async (name, selector, step, how) => {
    const tour = await play([{ title: 'One' }, { title: 'Two', target: selector, ...step }, { title: 'Three' }], how);
    try {
      await tour.settledAt(0);
      await tour.page.keyboard.press('Enter');
      await tour.settledAt(1);
      const why = await tour.wrong(selector);
      await tour.page.keyboard.press('ArrowRight');
      await tour.settledAt(2);
      said(!why && !tour.errors.length, `${name}: lit where it is seen, and → goes on${why ? `: ${why}` : ''}${tour.errors.length ? `: ${tour.errors.join('; ')}` : ''}`);
    } finally {
      await tour.page.close();
    }
  };
  const one = async (name, run) => {
    try {
      await run();
    } catch (error) {
      said(false, `${name}: ${error.message.split('\n')[0]}`);
    }
  };
  const inPanel = [
    ['a folded panel', '#in-c', 'c'],
    ['a tab never opened', '#in-b', 'b'],
    ['a closed view', '#in-d', 'd'],
  ];
  for (const [where, selector, view] of inPanel) {
    await one(`${where}, not named`, () => shows(`${where}, not named`, selector, {}));
    await one(`${where}, named`, () => shows(`${where}, named`, selector, { within: view }));
    await one(`${where}, an older page`, () => shows(`${where}, over an older page whose openView unfolds nothing`, selector, {}, { side: 'older', older: true }));
  }
  await one('the page over itself', () => shows('a folded panel, the page touring itself', '#in-c', {}, { own: true, side: 'none' }));
  await one("a template's word", () => shows("a folded panel, in a template's word beside its own older side", '#in-c', {}, { word: TEMPLATE_WORD, older: true }));
  await one('a closed section', () => shows('a closed section', '#indetails', {}));
  // The twelfth row lies inside the window and outside its list: seen by nobody, though nothing says it is off the page.
  await one('far down a list', () => shows('a target far down in a list', '#item-12', {}));

  // A stage drawn at twice its size: its boxes stand so on the screen, their own sizes are not those.
  await one('a page drawn larger', async () => {
    const tour = await play([{ title: 'One' }, { title: 'Two', target: '#scaled' }, { title: 'Three', target: '#row-20' }]);
    await tour.settledAt(0);
    await tour.frame.evaluate(() => {
      const rows = Array.from({ length: 40 }, (_, at) => `<div id="row-${at}" style="height:12px;font-size:10px">${at}</div>`).join('');
      document.body.insertAdjacentHTML('beforeend', `<div style="position:fixed;left:300px;top:240px;width:120px;height:90px;overflow:hidden;transform:scale(2);transform-origin:0 0;z-index:9;background:#222"><div id="rows" style="height:48px;overflow:auto">${rows}</div><p id="scaled" style="position:absolute;left:80px;top:60px;margin:0">in</p></div>`);
    });
    await tour.page.keyboard.press('Enter');
    await tour.settledAt(1);
    const [seen, still] = [await tour.wrong('#scaled'), await tour.frame.evaluate(() => document.querySelector('#rows').scrollTop)];
    await tour.page.keyboard.press('Enter');
    await tour.settledAt(2);
    const [row, scrolled] = [await tour.wrong('#row-20'), await tour.frame.evaluate(() => document.querySelector('#rows').scrollTop)];
    said(!seen && still === 0 && !row && Math.abs(scrolled - (21 * 12 - 48)) <= 1, `in a stage drawn at twice its size what can be seen is lit and moves nothing, and a list is scrolled as far as it needs${seen || row ? `: ${seen ?? row}` : ''} (${still}, ${scrolled})`);
    await tour.page.close();
  });

  // A film of a step that opens a folded panel and lights what is in it, in test/out/tour-folded.png.
  await one('a film', async () => {
    const tour = await play([{ title: 'Before', says: 'The panel at the foot is folded away.' }, { title: 'In the folded panel', says: 'It opens, and what the words speak of is lit.', target: '#in-c' }], { width: 900 });
    await tour.settledAt(0);
    const frames = [await tour.page.screenshot()];
    const times = [1500];
    await tour.page.keyboard.press('Enter');
    for (let n = 0; n < 14; n += 1) {
      frames.push(await tour.page.screenshot());
      times.push(90);
    }
    await tour.settledAt(1);
    const why = await tour.wrong('#in-c');
    frames.push(await tour.page.screenshot());
    times.push(2500);
    mkdirSync('test/out', { recursive: true });
    writeFileSync('test/out/tour-folded.png', moving(frames, times));
    writeFileSync('test/out/tour-folded-end.png', frames.at(-1));
    writeFileSync('test/out/tour-folded-start.png', frames[0]);
    said(!why, `a film of a folded panel opened and lit, in test/out/tour-folded.png${why ? `: ${why}` : ''}`);
    await tour.page.close();
  });

  await one('a put-away panel', async () => {
    for (const within of [undefined, 'e']) {
      const tour = await play([{ title: 'One' }, { title: 'Two', target: '#in-e', ...(within ? { within } : {}) }, { title: 'Three', target: '#open-b' }], { width: 620 });
      await tour.settledAt(0);
      const away = await tour.frame.evaluate(() => window.theApp.away.has('e'));
      await tour.page.keyboard.press('Enter');
      await tour.settledAt(1);
      const why = await tour.wrong('#in-e');
      await tour.page.keyboard.press('ArrowRight');
      await tour.settledAt(2);
      const under = await tour.wrong('#open-b');
      said(away && !why && !under, `a panel a narrow window put away, ${within ? 'named' : 'not named'}: shown and lit, and gone again for what lies under it${why || under ? `: ${why ?? under}` : ''}${away ? '' : ' (it was not put away)'}`);
      await tour.page.close();
    }
  });

  await one('open already', async () => {
    const tour = await play([{ title: 'One', target: '#in-a', within: 'a' }, { title: 'Two', target: '#grip' }]);
    await tour.settledAt(0);
    const why = await tour.wrong('#in-a');
    await tour.page.keyboard.press('Enter');
    await tour.settledAt(1);
    const [opened, after] = [await tour.opened(), await tour.layout()];
    said(!why && !opened.length && after === tour.before, `a panel open already is left as it is: nothing opened, nothing moved${why ? `: ${why}` : ''} (${JSON.stringify(opened)})`);
    await tour.page.close();
  });

  await one('nowhere', async () => {
    const tour = await play([{ title: 'One', target: '#nowhere', light: '#nowhere' }, { title: 'Two', target: '#nowhere-2', within: 'd' }]);
    await tour.settledAt(0);
    const [why, opened, after] = [await tour.problem(), await tour.opened(), await tour.layout()];
    said(/^It could not find #nowhere on the page as it stands now\./.test(why ?? '') || /could not find what it speaks of/.test(why ?? ''), `a target that is nowhere: today's sentence (${why})`);
    said(after === tour.before, `and the layout after is as before, word for word${after === tour.before ? '' : `: ${after}`}`);
    // Once for the target; the light asks once more after it has settled.
    const times = ['b', 'c', 'd', 'e'].map((id) => opened.filter((view) => view === id).length);
    said(times.every((n) => n >= 0 && n <= 2) && times.slice(0, 3).every((n) => n >= 1) && !opened.includes('/away'), `each view was tried once for the target and once for its light, never an address (${JSON.stringify(opened)})`);
    await tour.page.keyboard.press('Enter');
    await tour.settledAt(1);
    const named = await tour.problem();
    said(/#nowhere-2/.test(named ?? '') && /“View D”/.test(named ?? ''), `where the step names a panel, its title is said (${named})`);
    await tour.page.close();
  });

  await one('light a press opens', async () => {
    const tour = await play([{ title: 'One', target: '#open-b', do: 'press', light: '#in-b' }, { title: 'Two' }]);
    await tour.settledAt(0);
    const [why, opened] = [await tour.wrong('#in-b'), await tour.opened()];
    said(!why && JSON.stringify(opened) === '["b"]', `what the press itself opens is lit, and no other panel is touched (${JSON.stringify(opened)})${why ? `: ${why}` : ''}`);
    await tour.page.close();
  });

  await one('light alone', async () => {
    const tour = await play([{ title: 'One', light: '#in-c' }, { title: 'Two' }]);
    await tour.settledAt(0);
    const why = await tour.wrong('#in-c');
    said(!why, `what a step only lights, in a folded panel, is opened once the settling has not found it${why ? `: ${why}` : ''}`);
    await tour.page.close();
  });

  await one('a drag', async () => {
    const tour = await play([{ title: 'One', target: '#grip', do: 'drag', to: '#in-c' }, { title: 'Two' }]);
    await tour.settledAt(0);
    const [why, dropped] = [await tour.problem(), await tour.frame.evaluate(() => window.dropped)];
    said(!why && dropped === 1, `a drag to a folded panel opens it and ends there (${dropped} drop)${why ? `: ${why}` : ''}`);
    await tour.page.close();
  });

  await one('Back', async () => {
    const tour = await play([{ title: 'One', target: '#item-12' }, { title: 'Two', target: '#in-d' }]);
    await tour.settledAt(0);
    await tour.page.keyboard.press('Enter');
    await tour.settledAt(1);
    await tour.frame.evaluate(() => (document.querySelector('#list').scrollTop = 0));
    await tour.page.keyboard.press('ArrowLeft');
    await tour.settledAt(0);
    const first = await tour.wrong('#item-12');
    await tour.frame.evaluate(() => window.theApp.closeTab('d'));
    await tour.page.keyboard.press('Enter');
    await tour.settledAt(1);
    const second = await tour.wrong('#in-d');
    said(!first && !second, `Back to a step far down a list, and on again to a view closed since${first || second ? `: ${first ?? second}` : ''}`);
    await tour.page.close();
  });

  // A wait goes on only once what it waits for can be seen.
  const waited = async (name, step, { before, expect }) => {
    const tour = await play([{ title: 'One' }, { title: 'Two', do: 'wait', ...step }, { title: 'Three' }]);
    await tour.settledAt(0);
    await before?.(tour);
    await tour.page.keyboard.press('Enter');
    const began = Date.now();
    await tour.settledAt(1);
    const [why, opened] = [await tour.problem(), await tour.opened()];
    const ok = await expect({ why, opened, ms: Date.now() - began, tour });
    said(ok && !tour.errors.length, `${name} (${why ?? 'no problem'}, opened ${JSON.stringify(opened)}, ${Date.now() - began} ms)`);
    await tour.page.close();
  };
  const seen = (tour, selector) => tour.frame.evaluate((selector) => document.querySelector(selector)?.checkVisibility() ?? false, selector);
  // Shown once and folded again, so that it is on the page and hidden.
  const built = (tour) => tour.frame.evaluate(async () => {
    window.theApp.openView('c');
    await new Promise((done) => setTimeout(done, 100));
    window.theApp.foldGroup('g-low', true);
    window.opened.length = 0;
  });
  await one('a wait for something hidden', () => waited('a wait for something hidden in a panel opens it when the time is up, and it counts', { until: '#in-c' }, { before: built, expect: async ({ why, ms, tour }) => !why && ms > 9000 && (await seen(tour, '#in-c')) }));
  await one('a wait left behind', async () => {
    const tour = await play([{ title: 'One' }, { title: 'Two', do: 'wait', until: '#in-c' }, { title: 'Three' }]);
    await tour.settledAt(0);
    await built(tour);
    await tour.page.keyboard.press('Enter');
    await tour.page.waitForFunction(() => document.querySelector('.mg-tour').dataset.tourStep === '1');
    await tour.page.keyboard.press('Enter');
    await tour.settledAt(2);
    await tour.page.waitForTimeout(11000);
    const opened = await tour.opened();
    said(!opened.length, `a wait the tour has gone on from opens nothing when its time is up (${JSON.stringify(opened)})`);
    await tour.page.close();
  });
  await one('a wait for something shown later', () =>
    waited('a wait for something shown later goes on once it is, and opens nothing', { until: '#shown' }, {
      before: (tour) => tour.frame.evaluate(() => setTimeout(() => document.querySelector('#grip').insertAdjacentHTML('afterend', '<p id="shown">shown</p>'), 900)),
      expect: ({ why, opened, ms }) => !why && !opened.length && ms > 500 && ms < 6000,
    }),
  );
  await one('a wait for something hidden, then shown', () =>
    waited('a wait for something there and hidden goes on only once it is seen', { until: '#veiled' }, {
      before: (tour) => tour.frame.evaluate(() => {
        document.querySelector('#grip').insertAdjacentHTML('afterend', '<p id="veiled" style="display:none">veiled</p>');
        setTimeout(() => (document.querySelector('#veiled').style.display = ''), 900);
      }),
      expect: ({ why, ms }) => !why && ms > 500 && ms < 6000,
    }),
  );
  await one('a wait for an empty mark', () => waited('a wait for an empty mark counts it', { until: '#mark' }, { expect: ({ why, ms }) => !why && ms < 5000 }));
  await one('a wait with within', () => waited('a wait that names its panel opens it at once', { until: '#in-c', within: 'c' }, { expect: ({ why, opened, ms }) => !why && ms < 6000 && opened.includes('c') }));

  await one('places', async () => {
    const tour = await play([{ title: 'One', target: '#in-d', within: 'd' }, { title: 'Two', target: '#in-b' }], { places: true });
    await tour.settledAt(0);
    const [why, after] = [await tour.problem(), await tour.layout()];
    await tour.page.keyboard.press('Enter');
    await tour.settledAt(1);
    const tab = await tour.wrong('#in-b');
    said(/could not find #in-d/.test(why ?? '') && after === tour.before && !tab, `in places a view that is not open is left closed and the address kept; a tab behind another is still shown${tab ? `: ${tab}` : ''}`);
    await tour.page.close();
  });

  await one('no app', async () => {
    const tour = await play([{ title: 'One', target: '#in-c', within: 'c' }, { title: 'Two', target: '#indetails' }], { side: 'none' });
    await tour.settledAt(0);
    const why = await tour.problem();
    await tour.page.keyboard.press('Enter');
    await tour.settledAt(1);
    const section = await tour.wrong('#indetails');
    said(/could not find #in-c/.test(why ?? '') && !section && !tour.errors.length, `a page with no app says so as before, and still opens a closed section${section ? `: ${section}` : ''}`);
    await tour.page.close();
  });
}
