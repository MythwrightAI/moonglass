// The Code runs (moonglass-126, M8), measured as Mythwright's client draws a block's Run (`views/ranblock.tsx`,
// `code.css`): at 12.5 px, 2 px up into the block's room and 10 px over what follows; a bar at least 28 px tall with Run
// 2 by 12 px in and how it ended 10 px after it, in the error ink where it went wrong; what it printed in a box 6 by 10 px
// in with a line round it, 4 px under the bar, in the monospace at most 260 px tall; the hidden tests at 600 in the good
// ink or the error ink with what failed. By the keys: Run by Enter and Space, a question asked first with the keyboard
// on Run it, Esc putting it away and the keyboard back on Run, Run it running; a refusal said; Run that may not be
// pressed doing nothing; No Run saying why. At flat the same. The shot `code-runs`.
//
//   node test/coderuns.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('coderuns', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-coderuns';
const block = (lang) => `${view} .demo-coderun[data-lang="${lang}"]`;

async function open(tier) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1100 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=${tier}`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  const palette = async (name) => {
    await page.keyboard.press('Control+k');
    await page.waitForSelector('.mg-palette-field');
    await page.keyboard.type(name);
    await page.waitForFunction((name) => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === name, name, { timeout: 5000 });
    await page.keyboard.press('Enter');
    await page.waitForSelector('.mg-palette:not([data-presence="leaving"])', { state: 'detached', timeout: 5000 });
  };
  await palette('Look: grid-iron');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'grid-iron');
  await palette('Open view: Code runs');
  await page.waitForSelector(`${view} .mg-code-run-button`);
  // The view is given the keyboard a frame after it is drawn: waited for and let go, so the shot is the page at rest.
  await page.waitForFunction((view) => Boolean(document.querySelector(view)?.closest('[data-view]')?.contains(document.activeElement)), view, { timeout: 5000 });
  await page.evaluate(() => document.activeElement?.blur());
  return { page, errors };
}

const focused = (page) => page.evaluate(() => ({ text: document.activeElement?.textContent?.trim() ?? '', lang: document.activeElement?.closest('.demo-coderun')?.dataset.lang ?? '' }));
const shows = (page, selector) => page.waitForSelector(selector, { timeout: 5000 }).then(() => true, () => false);
const gone = (page, selector) => page.waitForSelector(selector, { state: 'detached', timeout: 5000 }).then(() => true, () => false);

for (const tier of ['full', 'flat']) {
  const { page, errors } = await open(tier);
  try {
    // The rust block's last run is there from the start: measured before anything is pressed.
    const at = await page.evaluate((rust) => {
      const style = (one) => getComputedStyle(one);
      const box = (one) => one.getBoundingClientRect();
      const run = document.querySelector(`${rust} .mg-code-run`);
      const bar = run.querySelector('.mg-code-run-bar');
      const button = run.querySelector('.mg-code-run-button');
      const ended = run.querySelector('.mg-code-run-ended');
      const out = run.querySelector('.mg-code-run-out');
      const pre = out.querySelector('pre');
      const words = document.querySelector(rust).closest('.mg-prose');
      return {
        size: style(run).fontSize,
        margin: `${style(run).marginTop} ${style(run).marginBottom}`,
        bar: box(bar).height,
        gap: style(bar).columnGap,
        pad: `${style(button).paddingTop} ${style(button).paddingLeft}`,
        after: box(ended).left - box(button).right,
        ended: ended.textContent,
        endedInk: style(ended).color,
        words: style(words).color,
        outPad: `${style(out).paddingTop} ${style(out).paddingLeft}`,
        outLine: `${style(out).borderTopWidth} ${style(out).borderTopStyle}`,
        under: box(out).top - box(bar).bottom,
        mono: style(pre).fontFamily === style(document.documentElement).getPropertyValue('--mg-mono').trim() || style(pre).fontFamily.includes('mono'),
        tall: box(pre).height,
        scrolls: pre.scrollHeight > pre.clientHeight,
        said: [...out.querySelectorAll('.mg-code-run-said')].map((one) => one.textContent),
        mayNot: button.getAttribute('aria-disabled') === 'true' && button.title.includes('extensions:rust'),
      };
    }, block('rust'));
    said(at.size === '12.5px' && at.margin === '-2px 10px' && at.bar >= 28 && at.gap === '10px' && at.pad === '2px 12px' && Math.abs(at.after - 10) < 0.6, `${tier}: a block's Run at 12.5 px, -2 and 10 px round it, its bar ${at.bar} px tall, Run ${at.pad} in and how it ended ${at.after.toFixed(1)} px after it`);
    said(at.ended.startsWith('Exit code 0 · 1.24 s, built in 3.2 s · ada, yesterday') && at.endedInk === at.words, `${tier}: how it ended in the words' ink: ${at.ended}`);
    said(at.outPad === '6px 10px' && at.outLine === '1px solid' && Math.abs(at.under - 4) < 0.6 && at.mono && at.tall <= 260.5 && at.scrolls, `${tier}: what it printed in a box ${at.outPad} in with a 1 px line, 4 px under the bar, in the monospace ${at.tall} px tall at most and scrolling`);
    said(at.said.includes('Ran before this block was changed.') && at.said.includes('More was printed than is kept.') && at.mayNot, `${tier}: a run of an earlier text and more printed than kept said, and Run not this reader's says why (${at.said.join(' ')})`);
    // The block with a run already under it, brought into sight in its group: the shot is the block alone, nothing of the
    // panels round it.
    if (tier === 'full') {
      await page.locator(block('rust')).scrollIntoViewIfNeeded();
      await pictures.look(page, 'code-runs', { clip: await page.locator(block('rust')).boundingBox() });
    }

    // Run by the keys: Enter, then Space again.
    await page.focus(`${block('python')} .mg-code-run-button`);
    await page.keyboard.press('Enter');
    const ran = await shows(page, `${block('python')} .mg-code-run-output:has-text("Frame 4")`);
    await page.keyboard.press('Space');
    const again = await shows(page, `${block('python')} .mg-code-run-ended:has-text("run 2")`);
    const tests = await page.evaluate((python) => {
      const one = document.querySelector(`${python} .mg-code-run-tests-said`);
      return { words: one.textContent, weight: getComputedStyle(one).fontWeight, ink: getComputedStyle(one).color, good: getComputedStyle(one).getPropertyValue('--mg-good').trim() };
    }, block('python'));
    const still = await focused(page);
    said(ran && again && tests.words === 'All 3 hidden tests passed' && tests.weight === '600' && still.lang === 'python' && still.text === 'Run', `${tier}: Enter runs a block and Space runs it again, its tests said at 600 (${tests.words}), the keyboard kept on Run`);

    // A question asked first: the keyboard on Run it, Esc puts it away and gives the keyboard back to Run.
    await page.focus(`${block('sh')} .mg-code-run-button`);
    await page.keyboard.press('Enter');
    const asked = await shows(page, `${block('sh')} .mg-code-run-asking:not([data-presence="leaving"])`);
    await page.waitForFunction(() => document.activeElement?.classList.contains('mg-code-run-yes'), null, { timeout: 5000 }).catch(() => {});
    const onYes = await focused(page);
    await page.keyboard.press('Escape');
    const putAway = await gone(page, `${block('sh')} .mg-code-run-asking`);
    const back = await focused(page);
    said(asked && onYes.text === 'Run it' && putAway && back.lang === 'sh' && back.text === 'Run', `${tier}: a block asked about first asks with the keyboard on Run it, and Esc puts the question away with the keyboard back on Run`);
    await page.keyboard.press('Enter');
    await shows(page, `${block('sh')} .mg-code-run-yes`);
    await page.waitForFunction(() => document.activeElement?.classList.contains('mg-code-run-yes'), null, { timeout: 5000 }).catch(() => {});
    await page.keyboard.press('Enter');
    const failed = await shows(page, `${block('sh')} .mg-code-run-errors`);
    const wrong = await page.evaluate((sh) => {
      const ended = document.querySelector(`${sh} .mg-code-run-ended`);
      const errors = document.querySelector(`${sh} .mg-code-run-errors`);
      const tests = document.querySelector(`${sh} .mg-code-run-tests-said`);
      const error = getComputedStyle(ended).getPropertyValue('--mg-error').trim();
      const probe = document.createElement('span');
      probe.style.color = error;
      document.body.append(probe);
      const ink = getComputedStyle(probe).color;
      probe.remove();
      return { ended: ended.textContent, wrong: getComputedStyle(ended).color === ink && getComputedStyle(errors).color === ink && getComputedStyle(tests).color === ink, tests: tests.textContent, failed: [...document.querySelectorAll(`${sh} .mg-code-run-tests-failed li`)].map((one) => one.textContent), wall: [...document.querySelectorAll(`${sh} .mg-code-run-said`)].some((one) => one.textContent === 'Run with no wall.') };
    }, block('sh'));
    const afterYes = await focused(page);
    said(failed && wrong.wrong && wrong.ended.startsWith('Exit code 1') && wrong.tests === '1 of 2 hidden tests passed' && wrong.failed[0] === 'the paint booth is lit' && wrong.wall && afterYes.text === 'Run', `${tier}: answered yes it runs, how it ended, its errors and its tests in the error ink (${wrong.ended}; ${wrong.tests}), with no wall said, the keyboard back on Run`);

    // A refusal said under the bar; Run that may not be pressed does nothing; No Run says why and is put away again.
    await page.click(`${block('js')} .mg-code-run-button`);
    const refused = await shows(page, `${block('js')} .mg-code-run-refused:has-text("The runner is busy")`);
    const before = await page.evaluate((rust) => document.querySelector(`${rust} .mg-code-run-ended`).textContent, block('rust'));
    // Pressed all the same (the pointer is not held back by aria-disabled, as the browser's own pointer is not).
    await page.click(`${block('rust')} .mg-code-run-button`, { force: true });
    await page.focus(`${block('rust')} .mg-code-run-button`);
    await page.keyboard.press('Enter');
    const after = await page.evaluate((rust) => ({ ended: document.querySelector(`${rust} .mg-code-run-ended`).textContent, asking: Boolean(document.querySelector(`${rust} .mg-code-run-asking, ${rust} .mg-code-run-refused`)) }), block('rust'));
    said(refused && after.ended === before && !after.asking, `${tier}: a refusal is said under its bar, and Run that may not be pressed changes nothing pressed or by Enter`);
    await page.focus(`${block('haskell')} .mg-code-run-why`);
    await page.keyboard.press('Enter');
    const why = await shows(page, `${block('haskell')} .mg-code-run-unable:has-text("ghc")`);
    await page.keyboard.press('Enter');
    const whyGone = await gone(page, `${block('haskell')} .mg-code-run-unable`);
    said(why && whyGone, `${tier}: a block nothing runs has No Run, which says why by Enter and puts it away again`);
    said(errors.length === 0, `${tier}: no error${errors.length ? `: ${errors.join('; ')}` : ''}`);
  } catch (error) {
    said(false, `${tier}: the check ran to its end: ${error.stack ?? error}`);
  } finally {
    await page.close();
  }
}
await browser.close();
process.exit(end('coderuns'));
