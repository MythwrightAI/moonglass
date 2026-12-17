// The inspector's browser check (decision 0016), on the demo's bubbles and flowers pages, in a headless Chromium on
// WebGPU (helpers in src/check/browser.mjs, the page seeded):
//
// - hovering a bubble draws nothing and shows a pointer; a click locks the targeting display onto it (the composer
//   keeping the keyboard), with its readout and structural integrity; it follows the bubble with the pointer away;
//   Esc and a click on empty space let it go; a click on the composer's field locks nothing; popped, it says RUPTURE;
// - a press on a control of each WAI-ARIA widget role over a bubble is the control's, never the inspector's;
// - the label keeps 12 px off the content for the bubbles nearest it; nothing on the reduced tier;
// - a petal on the flowers page, with its own fields.
//
//   node test/inspect.mjs [address] [--shots]   --shots writes docs/shots/inspect-*.png at twice the pixels (look: crisp)

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, reporter } from '../src/check/browser.mjs';
import { baselines } from '../src/check/baseline.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const root = args.find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const shots = args.includes('--shots');
const { said, end } = reporter();
// Each shot held to its baseline: the whole page, its canvases (the scene and the display, which move) and the controls'
// running figures left out; the crop round the thing is written for people with --shots.
const pictures = baselines('inspect', said);

// The display's own times (src/backdrop/hud.ts): it snaps onto a thing in SNAP_MS and fades out in LEAVE_MS, each
// advanced in the layer's frames. A check waits for the phase it names, never a fixed while: three copies at once on
// the software WebGPU draw a frame every 100 to 400 ms, and a fixed 300 or 400 ms raced the frames (one copy in three).
const SNAP_MS = 160;
const LEAVE_MS = 220;
/**
 * WAI-ARIA 1.2's widget roles a person presses, types into or drags, the composite ones among them: a control of each
 * is the page's, never the inspector's. Left out: `progressbar` (it shows, nobody presses it), `tabpanel` (a region of
 * content, like any other) and `separator` (a line, pressed only as a splitter, which is focusable and so already a control).
 */
const WIDGET_ROLES = ['button', 'checkbox', 'gridcell', 'link', 'menuitem', 'menuitemcheckbox', 'menuitemradio', 'option', 'radio', 'scrollbar', 'searchbox', 'slider', 'spinbutton', 'switch', 'tab', 'textbox', 'treeitem', 'combobox', 'grid', 'listbox', 'menu', 'menubar', 'radiogroup', 'tablist', 'tree', 'treegrid'];

const inspected = (page) => page.evaluate(() => window.moonglassBubbles.inspected());
const things = async (page) => {
  const now = await page.evaluate(() => window.moonglassBubbles.probe());
  return (now.bubbles ?? now.things).map((one) => ({ ...one, reach: one.radius ?? Math.max(12, one.size * 1.15), live: one.state ? one.state === 'live' : one.live }));
};
/**
 * A thing well away from the content and the panel, the largest; a bubble grown whole and with a while to live, so a
 * pop asked of it pops it (one still growing, or at the end of its life, is not popped). Its middle in the window, where
 * a press can reach it: one drifting past the top was chosen, its press never came and it had left before its pop.
 */
const pick = async (page) => (await things(page)).filter((one) => one.live && one.room > 40 && !one.passer && one.x > 0 && one.x < 1000 && one.y > 0 && one.y < 860 && one.grown !== false && !(one.left < 4)).sort((a, b) => b.reach - a.reach)[0];
/**
 * Waits for the display to say `phase`, and says how long it took from the last press or key (stamped in the page as it
 * was heard) and the longest gap between frames meanwhile: { took, worst, phase }. The display advances in the layer's
 * own frames, which come at the backdrop's pace and wait on the GPU (decision 0051), so a gap is the longer of the
 * page's and the layer's. A display that keeps its time takes at most `ms` and the frame it is seen in after, so
 * `took <= ms + 2 * worst` holds however slow the frames.
 */
const settled = (page, phase, ms) =>
  page.evaluate(
    ({ phase, ms }) =>
      new Promise((done) => {
        const from = window.__pressed ?? performance.now();
        let last = from;
        let worst = 0;
        // The layer's frames, by the count it has drawn: the gap between two it drew, from the press on.
        let drawn = window.moonglassBubbles.stats()?.drawn ?? 0;
        let drewAt = from;
        const look = (t) => {
          worst = Math.max(worst, t - last);
          last = t;
          const count = window.moonglassBubbles.stats()?.drawn ?? 0;
          if (count !== drawn) {
            worst = Math.max(worst, t - drewAt);
            drawn = count;
            drewAt = t;
          }
          const now = window.moonglassBubbles.inspected()?.phase;
          if (now === phase || performance.now() - from > 4000) done({ took: Math.round(performance.now() - from), worst: Math.round(worst), phase: now, ok: now === phase && performance.now() - from <= ms + 2 * worst });
          else requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }),
    { phase, ms },
  );
/** How far from grey the display's solid pixels are (its ground, drawn see-through, left out), on average: the spread of their channels (moonglass-101). */
const spread = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector('canvas.mg-backdrop-hud');
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let sum = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 235) continue;
      sum += Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]);
      count += 1;
    }
    return count ? sum / count : 0;
  });
/** The display's ink against its ground in a look, as the page resolves them: their contrast. */
const contrast = (page, theme, light) =>
  page.evaluate(
    ({ theme, light }) => {
      const root = document.documentElement;
      const was = { theme: root.dataset.theme, light: root.hasAttribute('data-light') };
      root.dataset.theme = theme;
      root.toggleAttribute('data-light', light);
      const probe = document.createElement('span');
      document.body.append(probe);
      const rgb = (name) => ((probe.style.color = `var(${name})`), getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map(Number));
      const lum = ([r, g, b]) => [r, g, b].map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
      const pair = (a, b) => {
        const [x, y] = [lum(rgb(a)), lum(rgb(b))].sort((p, q) => q - p);
        return (x + 0.05) / (y + 0.05);
      };
      const found = { ink: pair('--mg-hud-ink', '--mg-hud-ground'), value: pair('--mg-hud-value', '--mg-hud-ground') };
      probe.remove();
      if (was.theme === undefined) delete root.dataset.theme;
      else root.dataset.theme = was.theme;
      root.toggleAttribute('data-light', was.light);
      return found;
    },
    { theme, light },
  );

/** How many of the display's own pixels are drawn (its canvas is 2D: read straight). */
const drawn = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector('canvas.mg-backdrop-hud');
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let count = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 40) count += 1;
    return count;
  });

async function shot(page, target, name) {
  if (!shots) return;
  const state = await inspected(page);
  const box = state.label;
  const x0 = Math.max(0, Math.min(target.x - target.reach, box.x) - 30);
  const y0 = Math.max(0, Math.min(target.y - target.reach, box.y) - 30);
  const x1 = Math.min(1440, Math.max(target.x + target.reach, box.x + box.width) + 30);
  const y1 = Math.min(860, Math.max(target.y + target.reach, box.y + box.height) + 30);
  await page.screenshot({ path: join(here, '../docs/shots', `inspect-${name}.png`), clip: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 } });
}

const browser = await launch({ webgpu: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 });
  // Each press and key stamped as the page hears it, so a wait is timed from it and not from a round trip.
  await page.addInitScript(() => {
    for (const kind of ['pointerdown', 'keydown']) document.addEventListener(kind, () => (window.__pressed = performance.now()), { capture: true });
  });
  page.on('pageerror', (error) => said(false, `the page threw: ${error.message}`));
  await page.goto(`${root}/bubbles/?seed=5`);
  await page.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 30, null, { timeout: 30000 });
  said((await drawn(page)) === 0, 'nothing is shown before a bubble is chosen');
  const locked = (id) => page.waitForFunction((id) => { const now = window.moonglassBubbles.inspected(); return now?.phase === 'locked' && (id === undefined || now.id === id); }, id, { timeout: 3000 }).catch(() => {});
  const cursor = () => page.evaluate(() => document.documentElement.style.cursor);

  // Hovering shows only a pointer.
  let target = await pick(page);
  await page.mouse.move(target.x, target.y);
  await page.waitForTimeout(300);
  said((await inspected(page))?.phase === 'none' && (await drawn(page)) === 0 && (await cursor()) === 'pointer', `hovering a bubble draws nothing and shows a pointer (${await cursor()})`);

  // A click on it, with the composer's field holding the keyboard: it locks, and the field keeps the keyboard.
  await page.focus('.glass .mg-composer-field');
  target = await pick(page);
  await page.mouse.click(target.x, target.y);
  await locked(target.id);
  let state = await inspected(page);
  const names = state?.readout?.fields.map(([name]) => name) ?? [];
  said(state?.id === target.id && state.phase === 'locked', `a click on a bubble locks onto it (${state?.phase}, ${state?.id} for ${target.id})`);
  said(await page.evaluate(() => document.activeElement?.classList.contains('mg-composer-field')), 'and the composer keeps the keyboard');
  said(['radius', 'depth', 'velocity', 'age', 'life used', 'film mean', 'film min', 'wobble', 'ends'].every((one) => names.includes(one)) && state.readout.bar?.name === 'structural integrity', `with its readout and its structural integrity (${names.join(', ')}; ${state?.readout?.bar?.said})`);
  const pixels = await drawn(page);
  said(pixels > 2000, `the reticle, the leader and the label are drawn (${pixels} pixels)`);
  await shot(page, target, 'bubble');
  // Grey and of the look's own colours (moonglass-101); the accent back where an app says so; each look's ink and
  // values readable on its ground, dark and light.
  const grey = await spread(page);
  said(grey < 40, `drawn in the look's greys, not the accent (its pixels ${grey.toFixed(0)} from grey on average)`);
  await page.evaluate(() => document.documentElement.style.setProperty('--mg-hud-ink', 'var(--mg-accent)'));
  await page.waitForFunction((was) => {
    const canvas = document.querySelector('canvas.mg-backdrop-hud');
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let sum = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i + 3] >= 235) (sum += Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2])), (count += 1);
    return count && sum / count > was + 40;
  }, grey, { timeout: 3000 }).catch(() => {});
  const accented = await spread(page);
  said(accented > grey + 40, `an app saying --mg-hud-ink: var(--mg-accent) has the accent back (${accented.toFixed(0)} from grey)`);
  await page.evaluate(() => document.documentElement.style.removeProperty('--mg-hud-ink'));
  const reads = [];
  for (const [theme, light] of [['moon', false], ['grid-iron', false], ['grid-iron', true], ['rose-pine', true]]) reads.push([`${theme}${light ? ' light' : ''}`, await contrast(page, theme, light)]);
  said(reads.every(([, one]) => one.ink >= 3 && one.value >= 4.5), `its ink and values read on its ground in each look, dark and light (${reads.map(([name, one]) => `${name} ${one.ink.toFixed(1)} and ${one.value.toFixed(1)}`).join(', ')})`);

  // It stays locked as the bubble drifts, the pointer gone elsewhere.
  await page.mouse.move(30, 845);
  const was = { x: state.readout.x, y: state.readout.y };
  await page.waitForTimeout(700);
  state = await inspected(page);
  const moved = Math.hypot(state.readout.x - was.x, state.readout.y - was.y);
  said(state.id === target.id && state.phase === 'locked' && moved > 1, `it stays on the bubble and follows it as it drifts (${moved.toFixed(1)} px in 0.7 s, the pointer away)`);

  // Esc lets it go; a click on empty space lets it go; a click on the composer's field does not lock.
  await page.keyboard.press('Escape');
  let gone = await settled(page, 'none', LEAVE_MS);
  said(gone.ok, `Esc lets it go (in ${gone.took} ms, the frames ${gone.worst} ms apart at most)`);
  target = await pick(page);
  await page.mouse.click(target.x, target.y);
  await locked();
  const empty = await page.evaluate(() => {
    const p = window.moonglassBubbles.probe();
    for (let y = 840; y > 600; y -= 20) for (let x = 20; x < 900; x += 20) {
      if (!document.elementFromPoint(x, y)?.closest('button, input, textarea, .mg-backdrop-controls, .mg-composer-row') && p.bubbles.every((b) => Math.hypot(b.x - x, b.y - y) > b.radius * 1.3 + 10)) return { x, y };
    }
    return null;
  });
  await page.mouse.click(empty.x, empty.y);
  gone = await settled(page, 'none', LEAVE_MS);
  said(gone.ok, `a click on empty space lets it go (at ${empty.x}, ${empty.y}, in ${gone.took} ms, the frames ${gone.worst} ms apart at most)`);
  const field = await page.evaluate(() => { const box = document.querySelector('.glass .mg-composer-row').getBoundingClientRect(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; });
  await page.mouse.click(field.x, field.y);
  await page.waitForTimeout(300);
  said((await inspected(page))?.phase === 'none', 'a click on the composer’s field locks nothing');

  // A control of every WAI-ARIA widget role over a bubble hears the press whole (argofab-123: a menu's item over a
  // bubble lost its press to the inspector, which knew no menu item); and so do the words inside a menu's item.
  const missed = [];
  for (const role of [...WIDGET_ROLES, 'menuitem > span']) {
    const bubble = await pick(page);
    if (!bubble) {
      missed.push(`${role} (no bubble to press over)`);
      continue;
    }
    const at = await page.evaluate(({ role, id }) => {
      const one = window.moonglassBubbles.probe().bubbles.find((b) => b.id === id);
      if (!one) return null;
      const [outer, inner] = role.split(' > ');
      const control = document.createElement('div');
      control.setAttribute('role', outer);
      Object.assign(control.style, { position: 'fixed', left: `${one.x - 12}px`, top: `${one.y - 12}px`, width: '24px', height: '24px', zIndex: '50' });
      const pressed = inner ? control.appendChild(document.createElement(inner)) : control;
      if (inner) Object.assign(pressed.style, { display: 'block', width: '100%', height: '100%' });
      const heard = (window.__heard = []);
      for (const kind of ['pointerdown', 'mousedown', 'click']) pressed.addEventListener(kind, (event) => heard.push(`${kind}${event.defaultPrevented ? ' prevented' : ''}`));
      document.body.append(control);
      control.id = 'mg-widget-probe';
      return { x: one.x, y: one.y, under: document.elementFromPoint(one.x, one.y) === pressed };
    }, { role, id: bubble.id });
    if (!at) {
      missed.push(`${role} (its bubble gone before it was pressed)`);
      continue;
    }
    // A bubble behind the point as it is pressed, so the inspector would have it if the control were not one.
    const behind = await page.evaluate(({ x, y }) => window.moonglassBubbles.probe().bubbles.some((b) => Math.hypot(b.x - x, b.y - y) < b.radius), at);
    await page.mouse.click(at.x, at.y);
    const heard = await page.evaluate(() => window.__heard);
    const phase = (await inspected(page))?.phase;
    if (!at.under || !behind || heard.join(',') !== 'pointerdown,mousedown,click' || phase !== 'none') missed.push(`${role} (${at.under ? '' : 'not on top, '}${behind ? '' : 'no bubble behind, '}${heard.join(',') || 'heard nothing'}; ${phase})`);
    await page.evaluate(() => document.getElementById('mg-widget-probe')?.remove());
    if (phase !== 'none') {
      await page.keyboard.press('Escape');
      await settled(page, 'none', LEAVE_MS);
    }
  }
  said(missed.length === 0, `a press on a control of each widget role over a bubble reaches it, not the inspector (${WIDGET_ROLES.length + 1} pressed${missed.length ? `; missed: ${missed.join('; ')}` : ''})`);

  // The label keeps off the content: every bubble near it, clicked in turn (one just under the field among them).
  const content = (await page.evaluate(() => window.moonglassBubbles.probe())).clear;
  const near = (await things(page)).filter((one) => one.live && !one.passer && one.room > 4).sort((a, b) => a.room - b.room).slice(0, 6);
  let clashes = 0;
  let checked = 0;
  for (const one of near) {
    const now = (await things(page)).find((b) => b.id === one.id);
    if (!now) continue;
    await page.mouse.click(now.x, now.y);
    // A thing that ends as it is chosen (popped, gone off the edge) is let go; the next is tried.
    if (!(await settled(page, 'locked', SNAP_MS)).ok) continue;
    const seen = await inspected(page);
    if (seen?.phase !== 'locked' || !seen.label) continue;
    checked += 1;
    const box = seen.label;
    if (content.some((r) => box.x < r.x + r.width + 12 && box.x + box.width > r.x - 12 && box.y < r.y + r.height + 12 && box.y + box.height > r.y - 12)) clashes += 1;
    await page.keyboard.press('Escape');
    await settled(page, 'none', LEAVE_MS);
  }
  said(checked >= 3 && clashes === 0, `the label keeps 12 px off the content, for the ${checked} bubbles nearest it (${clashes} clashed)`);

  // Popped while locked: RUPTURE.
  target = await pick(page);
  await page.mouse.click(target.x, target.y);
  await locked(target.id);
  const popped = await page.evaluate((id) => window.moonglassBubbles.probe().pop(id), target.id);
  if (!popped) said(false, `the bubble chosen to pop could be popped (${JSON.stringify(target)})`);
  await page.waitForFunction(() => window.moonglassBubbles.inspected()?.phase === 'rupture', null, { timeout: 2000 }).catch(() => {});
  said((await inspected(page))?.phase === 'rupture', 'popped, it says RUPTURE');
  await page.waitForFunction(() => window.moonglassBubbles.inspected()?.phase === 'none', null, { timeout: 3000 }).catch(() => {});
  said((await inspected(page))?.phase === 'none', 'and then it is gone');

  // On the reduced tier: nothing.
  await page.evaluate(() => window.moonglassBubbles.tier('reduced'));
  await page.waitForTimeout(500);
  target = await pick(page);
  await page.mouse.click(target.x, target.y);
  await page.waitForTimeout(500);
  said((await inspected(page))?.phase === 'none', 'nothing on the reduced tier');
  // Held to its baseline once the behaviours are checked, so taking it never delays them.
  await pictures.look(page, 'inspect-bubble', { mask: ['.mg-backdrop-figures'], plain: false });
  await page.close();

  // A petal.
  const flowers = await browser.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 2 });
  await flowers.goto(`${root}/flowers/?seed=4&density=2`);
  await flowers.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 30, null, { timeout: 30000 });
  let petal = null;
  for (let i = 0; i < 20 && !petal; i += 1) {
    const one = await pick(flowers);
    await flowers.mouse.click(one.x, one.y);
    await flowers.waitForTimeout(250);
    const now = await inspected(flowers);
    if (now?.phase === 'locking' || now?.phase === 'locked') petal = { one, now };
  }
  const fields = petal?.now.readout.fields.map(([name]) => name) ?? [];
  said(Boolean(petal) && /PETAL|BLOSSOM/.test(petal.now.readout.kind) && fields.includes('spin') && fields.includes('fall'), `a petal shows its own readout (${petal?.now.readout.kind}: ${fields.join(', ')})`);
  if (petal && (await inspected(flowers))?.phase === 'locked') await shot(flowers, petal.one, 'petal');
  await pictures.look(flowers, 'inspect-petal', { mask: ['.mg-backdrop-figures'], plain: false });
  await flowers.close();
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('inspect'));
