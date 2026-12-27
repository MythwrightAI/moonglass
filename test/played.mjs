// The Played page in grid iron (moonglass-97, 98 and 99, gap 254): a page loaded from an address of its own into a frame
// of no origin, a new address drawing a new frame and the same one keeping it; played from the host by its messages, the
// hello answered with its state, the transport bar drawn once it is heard, play, a speed and a seek asked and said back,
// a state said by anything but its frame left unheard; Full screen under it; what stands while a visual is made as
// Mythwright's `.visual-standing`, 10 by 12 px in, a dashed edge 1 px in the strong line, 13 px on 18.85 in the dim ink,
// its stages with the one now in the text's ink, how long so far by its own clock, Stop at its right, and failed a solid
// edge in the text's ink. The shot `standing`.
//
//   node test/played.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('played', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-played';

try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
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
  await palette('Open view: Played page');
  await viewOpened(page);
  const heard = await page.waitForSelector(`${view} .mg-framed-player[data-played] .mg-transport`, { timeout: 5000 }).then(() => true, () => false);

  const frameOf = () =>
    page.evaluate((view) => {
      const frame = document.querySelector(`${view} iframe.mg-view-frame`);
      frame.dataset.seen ??= String(Math.random());
      return { src: frame.getAttribute('src'), srcdoc: frame.hasAttribute('srcdoc'), sandbox: frame.getAttribute('sandbox'), seen: frame.dataset.seen };
    }, view);
  const first = await frameOf();
  said(first.src === './framedsim.html#played-1' && !first.srcdoc && first.sandbox === 'allow-scripts', `a page loaded from its address (${first.src}) into a frame of no origin (sandbox "${first.sandbox}")`);
  said(heard, 'the hello is answered with its state, and the transport bar is drawn under the frame');

  const state = () => page.evaluate((view) => ({ playing: document.querySelector(`${view} .mg-tbtn-play`)?.getAttribute('aria-pressed') === 'true', speed: document.querySelector(`${view} .mg-speeds [aria-checked="true"]`)?.textContent, at: Number(document.querySelector(`${view} .mg-scrub input`)?.value ?? NaN) }), view);
  await page.click(`${view} .mg-tbtn-play`);
  await page.waitForFunction((view) => document.querySelector(`${view} .mg-tbtn-play`)?.getAttribute('aria-pressed') === 'true', view, { timeout: 3000 }).catch(() => {});
  const playing = await state();
  said(playing.playing, 'Play is asked of the page, and said back playing');
  await page.waitForFunction((view) => Number(document.querySelector(`${view} .mg-scrub input`)?.value) > 0, view, { timeout: 3000 }).catch(() => {});
  said((await state()).at > 0, `it says how far it has come as it plays (${(await state()).at})`);
  await page.click(`${view} .mg-tbtn-play`);
  await page.waitForFunction((view) => document.querySelector(`${view} .mg-tbtn-play`)?.getAttribute('aria-pressed') === 'false', view, { timeout: 3000 }).catch(() => {});
  const picker = page.locator(`${view} .mg-speed-now`);
  if (await picker.isVisible()) await picker.click();
  await page.locator(view).getByRole('radio', { name: '2×', exact: true }).click();
  await page.waitForFunction((view) => document.querySelector(`${view} .mg-speeds [aria-checked="true"]`)?.textContent === '2×', view, { timeout: 3000 }).catch(() => {});
  await page.evaluate((view) => {
    const input = document.querySelector(`${view} .mg-scrub input`);
    input.value = '0.5';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, view);
  await page.waitForFunction((view) => Math.abs(Number(document.querySelector(`${view} .mg-scrub input`)?.value) - 0.5) < 0.01, view, { timeout: 3000 }).catch(() => {});
  const asked = await state();
  said(!asked.playing && asked.speed === '2×' && Math.abs(asked.at - 0.5) < 0.01, `paused, 2× and a seek to half way asked and said back (${asked.speed}, ${asked.at})`);
  // A state said by anything but its frame is not heard.
  // Said after it, a hello to the frame: its answer comes after the stray state has been heard or not.
  await page.evaluate(
    (view) =>
      new Promise((done) => {
        const frame = document.querySelector(`${view} iframe.mg-view-frame`);
        const answered = (event) => event.source === frame.contentWindow && event.data?.['moonglass-demo'] && (removeEventListener('message', answered), requestAnimationFrame(done));
        addEventListener('message', answered);
        window.postMessage({ 'moonglass-demo': 'sim', state: { playing: true, step: null, speed: 4, n: 0, speeds: [4], at: 0.9 } }, '*');
        frame.contentWindow.postMessage({ 'moonglass-demo': 'sim' }, '*');
      }),
    view,
  );
  const unheard = await state();
  said(!unheard.playing && unheard.speed === '2×', 'a state said by anything but its frame is not heard');
  said(await page.$(`${view} .mg-framed-player-foot .mg-full-enter`).then((one) => !!one), 'Full screen under it');

  // A new address draws a new frame; the same one keeps it.
  await page.click(`${view} .demo-played-acts button:nth-child(2)`);
  said((await frameOf()).seen === first.seen, 'the same address keeps its frame');
  await page.click(`${view} .demo-played-acts button:nth-child(1)`);
  await page.waitForFunction((view) => document.querySelector(`${view} iframe.mg-view-frame`)?.getAttribute('src')?.endsWith('played-2'), view, { timeout: 3000 }).catch(() => {});
  const second = await frameOf();
  said(second.src.endsWith('#played-2') && second.seen !== first.seen, `another address draws a new frame (${second.src})`);

  // What stands while a visual is made.
  const standing = () =>
    page.evaluate((view) => {
      const box = document.querySelector(`${view} .mg-standing`);
      const probe = document.createElement('span');
      box.append(probe);
      const ink = (name) => ((probe.style.color = `var(${name})`), getComputedStyle(probe).color);
      const inks = { dim: ink('--mg-dim'), text: ink('--mg-text'), strong: ink('--mg-line-strong') };
      probe.remove();
      const style = getComputedStyle(box);
      const now = box.querySelector('[aria-current="step"]');
      return {
        inks,
        pad: style.padding,
        edge: `${style.borderTopWidth} ${style.borderTopStyle}`,
        edgeInk: style.borderTopColor,
        ink: style.color,
        type: `${style.fontSize} ${style.lineHeight}`,
        stages: [...box.querySelectorAll('.mg-standing-stages li')].map((one) => one.textContent).join(', '),
        now: now ? [now.textContent, getComputedStyle(now).color] : null,
        since: box.querySelector('.mg-standing-since')?.textContent ?? null,
        act: box.querySelector('.mg-standing-act')?.textContent ?? null,
        actRight: box.querySelector('.mg-standing-act') ? Math.round(box.getBoundingClientRect().right - box.querySelector('.mg-standing-act').getBoundingClientRect().right) : null,
      };
    }, view);
  const making = await standing();
  said(making.pad === '10px 12px' && making.edge === '1px dashed' && making.edgeInk === making.inks.strong && making.ink === making.inks.dim && making.type === '13px 18.85px', `what stands while it is made ${making.pad} in, ${making.edge} in the strong line, ${making.type} in the dim ink (as Mythwright's .visual-standing)`);
  said(making.stages === '✓Asked, ●Drawing, ○Checked' && making.now?.[0] === '●Drawing' && making.now?.[1] === making.inks.text, `its stages, the one now in the text's ink (${making.stages})`);
  said(making.act === 'Stop' && making.actRight === 13, `Stop at its right (${making.actRight} px in)`);
  const was = making.since;
  await page.waitForFunction(([view, was]) => document.querySelector(`${view} .mg-standing-since`)?.textContent !== was, [view, was], { timeout: 2500 }).catch(() => {});
  said(/^ · \d+ s$/.test(was ?? '') && (await standing()).since !== was, `how long so far by its own clock (${was?.trim()}, then ${(await standing()).since?.trim()})`);
  const box = await page.locator(`${view} .mg-standing`).boundingBox();
  await page.mouse.move(10, 890);
  await pictures.look(page, 'standing', { clip: { x: Math.floor(box.x) - 2, y: Math.floor(box.y) - 2, width: Math.ceil(box.width) + 4, height: Math.ceil(box.height) + 4 }, mask: [`${view} .mg-standing-since`] });
  await page.click(`${view} .mg-standing-act button`);
  const failed = await standing();
  said(failed.edge === '1px solid' && failed.ink === failed.inks.text && failed.act === 'Try again' && failed.since === null, `failed: a solid edge, the text's ink, ${failed.act} at its right`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('played'));
