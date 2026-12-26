// The Panel outlines in grid iron: an outline in a panel as Mythwright draws it beside a channel. What a group is for stands
// under its head (moonglass-195), at 12 px in the faint ink from where the group's lines begin, read out with the head, put
// away as the group is folded by the pointer and by the keys and back as it is opened, and there where the group has nothing
// in it yet; none under a group that says nothing. The act at a head's right is plain words, 26 px tall and 8 px in at its
// sides, its ground only as it is pointed at, and pressing it does not fold the group. The line shown is filled
// (moonglass-196) with the look's third grey, its words at the weight of the others: with the keyboard nowhere, pointed at, and
// with the keyboard on it or on another line, each told from the rest; the line over the one shown has none; a channel and a
// project opened the same; dark and light. The shots `outline-words` and `outline-shown`.
//
//   node test/paneloutlines.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('paneloutlines', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-paneloutlines';
const docs = `${view} [data-part="docs"]`;
const line = (id) => `${view} .mg-outline-line[data-line="${id}"]`;
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark' });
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
  await palette('Open view: Panel outlines');
  await viewOpened(page, { letGo: true });
  await page.waitForSelector(line('documents'));
  await page.mouse.move(1590, 990);

  // The words under each head that has some, by the head they are said of.
  const under = () =>
    page.evaluate((docs) => {
      const root = document.querySelector(docs);
      const probe = document.createElement('span');
      probe.style.color = 'var(--mg-faint)';
      root.append(probe);
      const faint = getComputedStyle(probe).color;
      probe.remove();
      return {
        faint,
        loose: root.querySelectorAll('.mg-outline-under').length,
        heads: [...root.querySelectorAll('.mg-outline-line-section')].map((head) => {
          const words = head.getAttribute('aria-describedby') && document.getElementById(head.getAttribute('aria-describedby'));
          if (!words) return { id: head.dataset.line, words: null };
          const style = getComputedStyle(words);
          const range = document.createRange();
          range.selectNodeContents(words);
          const next = words.nextElementSibling;
          return { id: head.dataset.line, words: words.textContent, size: style.fontSize, ink: style.color, left: range.getBoundingClientRect().left, under: words.previousElementSibling === head, lines: Math.round(range.getBoundingClientRect().height / parseFloat(style.lineHeight)), nextName: next?.querySelector('.mg-outline-name')?.getBoundingClientRect().left };
        }),
      };
    }, docs);
  const at = await under();
  const [documents, media, links] = at.heads;
  said(documents.words === 'Kept to hand for everybody in this channel, and told to its agents.' && documents.under && documents.size === '12px' && documents.ink === at.faint && documents.lines === 2, `what a group is for stands under its head at ${documents.size} in the faint ink (${documents.ink}), over ${documents.lines} lines, and is read out with it`);
  said(near(documents.left, documents.nextName, 1), `it begins where the group's lines do (${(documents.left - documents.nextName).toFixed(1)} px off)`);
  said(media.words === null && links.words?.startsWith('Nothing here yet') && at.loose === 2, 'a group that says nothing has no words under it, and one with nothing in it yet has its own');

  // The act in words.
  const act = `${line('documents')} .mg-outline-end button`;
  const drawn = () => page.evaluate((act) => ({ ground: getComputedStyle(document.querySelector(act)).backgroundColor, edge: getComputedStyle(document.querySelector(act)).borderTopColor, pad: getComputedStyle(document.querySelector(act)).paddingLeft, height: document.querySelector(act).getBoundingClientRect().height }), act);
  const rest = await drawn();
  const box = await page.locator(docs).boundingBox();
  await pictures.look(page, 'outline-words', { clip: { x: box.x - 6, y: box.y - 6, width: box.width + 12, height: box.height + 12 } });
  await page.hover(act);
  const clear = 'rgba(0, 0, 0, 0)';
  await page.waitForFunction(([act, clear]) => getComputedStyle(document.querySelector(act)).backgroundColor !== clear, [act, clear], { timeout: 3000 }).catch(() => {});
  const pointed = await drawn();
  said(rest.ground === clear && rest.edge === clear && near(rest.height, 26) && rest.pad === '8px' && pointed.ground !== clear, `the act at a head's right is plain words, ${rest.height} px tall and ${rest.pad} in, its ground only as it is pointed at (${pointed.ground})`);
  await page.click(act);
  const told = await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes('Add a document')), null, { timeout: 5000 }).then(() => true, () => false);
  said(told && (await page.locator(line('spec')).count()) === 1, 'pressed, it is told to the app and the group stays open');

  // Folded and opened, by a press and by the keys.
  await page.click(`${line('documents')} > .mg-outline-name`);
  await page.waitForSelector(line('spec'), { state: 'detached', timeout: 5000 });
  const folded = (await under()).heads[0].words;
  await page.keyboard.press('Enter');
  await page.waitForSelector(line('spec'), { timeout: 5000 });
  const back = (await under()).heads[0].words;
  said(folded === null && back === documents.words, 'folded by a press its words are put away with its lines, and Enter brings both back');
  await page.keyboard.press('ArrowDown');
  const next = await page.evaluate(() => document.activeElement?.dataset.line);
  said(next === 'spec', `the arrows pass the words by (↓ from the head goes to ${next})`);

  // Every group's head has the boxed mark, one with nothing in it yet too, which folds its words away (moonglass-204).
  const marks = () => page.evaluate((docs) => [...document.querySelectorAll(`${docs} .mg-outline-line-section`)].map((one) => ({ id: one.dataset.line, box: one.querySelectorAll(':scope > .mg-outline-twist > .mg-outline-box').length, open: one.getAttribute('aria-expanded') })), docs);
  const marked = await marks();
  said(marked.length === 3 && marked.every((one) => one.box === 1 && one.open === 'true'), `each group's head has the boxed mark, the empty one too (${marked.map((one) => `${one.id} ${one.box}`).join(', ')})`);
  const emptyWords = async () => (await under()).heads[2].words;
  const atFirst = await emptyWords();
  await page.click(`${line('links')} > .mg-outline-name`);
  const shut = [await emptyWords(), (await marks())[2].open];
  await page.keyboard.press('Enter');
  const opened = [await emptyWords(), (await marks())[2].open];
  await page.keyboard.press('ArrowLeft');
  const left = (await marks())[2].open;
  await page.keyboard.press('ArrowRight');
  const right = (await marks())[2].open;
  said(Boolean(atFirst) && shut[0] === null && shut[1] === 'false' && opened[0] === atFirst && opened[1] === 'true' && left === 'false' && right === 'true', 'the empty one folds its words away by a press, and Enter, ← and → turn it');

  // A button with its menu open: the look's third grey and no frame, beside one shut and one pointed at.
  const buttons = await page.evaluate(() => {
    const { preact, jsx, kit } = window.moonglassParts;
    const box = Object.assign(document.createElement('div'), { id: 'check-open' });
    box.style.cssText = 'position:fixed;left:320px;top:120px;display:flex;gap:12px;padding:12px;z-index:9998;background:var(--mg-panel-solid)';
    document.body.append(box);
    preact.render([false, true].flatMap((open) => [jsx.jsx(kit.IconButton, { label: 'Settings', icon: 'gear', open }, `icon-${open}`), jsx.jsx('button', { type: 'button', class: 'mg-button', 'aria-expanded': open, children: 'Places' }, `button-${open}`)]), box);
    const probe = Object.assign(document.createElement('span'), { style: 'background:var(--mg-switch-off)' });
    box.append(probe);
    const third = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return { third, all: [...box.children].map((one) => { const s = getComputedStyle(one); return { ground: s.backgroundColor, edge: s.borderTopColor, ring: s.outlineStyle, shadow: s.boxShadow }; }) };
  });
  const [iconShut, buttonShut, iconOpen, buttonOpen] = buttons.all;
  said([iconOpen, buttonOpen].every((one) => one.ground === buttons.third) && iconShut.ground !== buttons.third && buttonShut.ground !== buttons.third, `an open button is on the look's third grey (${iconOpen.ground}), one shut is not (${iconShut.ground})`);
  said(iconOpen.edge === iconShut.edge && buttonOpen.edge === buttonShut.edge && [iconOpen, buttonOpen].every((one) => one.ring === 'none' && one.shadow === 'none'), `and nothing is drawn round it (${iconOpen.edge}, ${iconOpen.shadow})`);
  await pictures.look(page, 'open-button', { clip: await page.locator('#check-open').boundingBox() });
  await page.evaluate(() => (window.moonglassParts.preact.render(null, document.querySelector('#check-open')), document.querySelector('#check-open').remove()));

  // The line shown.
  const places = `${view} [data-part="places"]`;
  const place = (id) => `${places} .mg-outline-line[data-line="${id}"]`;
  const lines = () =>
    page.evaluate((places) => {
      const root = document.querySelector(places);
      const probe = document.createElement('span');
      probe.style.backgroundColor = 'var(--mg-switch-off)';
      root.append(probe);
      const third = getComputedStyle(probe).backgroundColor;
      probe.remove();
      // A line pointed at has its ground drawn as a flat picture, so that it begins at its branch (moonglass-200).
      const groundOf = (style) => /linear-gradient\((.+?\)), /.exec(style.backgroundImage)?.[1] ?? style.backgroundColor;
      const all = [...root.querySelectorAll('.mg-outline-line')].map((one) => ({ id: one.dataset.line, shown: one.getAttribute('aria-current') === 'true', ground: groundOf(getComputedStyle(one)), ring: getComputedStyle(one).boxShadow !== 'none', weight: getComputedStyle(one.querySelector('.mg-outline-name')).fontWeight }));
      return { third, all, of: Object.fromEntries(all.map((one) => [one.id, one])) };
    }, places);
  const only = (at, id) => at.all.filter((one) => one.ground === at.third).map((one) => one.id).join() === id && at.of[id].shown;
  for (const look of ['dark', 'light']) {
    if (look === 'light') {
      await palette('Theme: light');
      await page.waitForFunction(() => document.documentElement.hasAttribute('data-light'));
    }
    await page.evaluate(() => document.activeElement?.blur());
    await page.mouse.move(1590, 990);
    await page.click(place('jigs'));
    await page.evaluate(() => document.activeElement?.blur());
    await page.mouse.move(1590, 990);
    const rest = await lines();
    const begins = await page.evaluate((place) => { const style = getComputedStyle(document.querySelector(place)); return [parseFloat(style.backgroundPositionX), parseFloat(style.paddingLeft), style.backgroundSize.split(', ').slice(0, 2).join(), style.borderTopRightRadius]; }, place('jigs'));
    said(begins[2] === `${begins[3]} ${begins[3]},${begins[3]} ${begins[3]}`, `${look}: its corners where it begins are as round as the line's own (${begins[2]}, ${begins[3]})`);
    said(begins[0] === begins[1] - 2 && begins[0] > 0, `${look}: the fill begins at the line's branch, ${begins[0]} px in`);
    said(only(rest, 'jigs') && rest.of.guide.ground === clear && rest.of.jigs.weight === rest.of.torque.weight, `${look}: with the keyboard nowhere, the line shown alone is filled (${rest.third}), its words at ${rest.of.jigs.weight} as the others', the line over it bare`);
    if (look === 'dark') {
      const b = await page.locator(places).boundingBox();
      await pictures.look(page, 'outline-shown', { clip: { x: b.x - 6, y: b.y - 6, width: b.width + 12, height: b.height + 12 } });
    }
    await page.hover(place('jigs'));
    const over = await lines();
    await page.hover(place('torque'));
    const beside = await lines();
    said(only(over, 'jigs') && only(beside, 'jigs') && beside.of.torque.ground !== clear && beside.of.torque.ground !== beside.third, `${look}: pointed at it keeps its ground, and another pointed at has a lighter one of its own (${beside.of.torque.ground})`);
    await page.mouse.move(1590, 990);
    await page.focus(place('jigs'));
    await page.keyboard.press('ArrowDown');
    const away = await lines();
    await page.keyboard.press('ArrowUp');
    const on = await lines();
    said(only(away, 'jigs') && away.of.torque.ring && away.of.torque.ground !== clear && !away.of.jigs.ring && only(on, 'jigs') && on.of.jigs.ring, `${look}: with the keyboard on another line each is told apart, and with it on the line shown that keeps its ground with the keyboard's line round it`);
    await page.click(place('paint'));
    const channel = await lines();
    await page.click(place('shop'));
    const project = await lines();
    said(only(channel, 'paint') && only(project, 'shop'), `${look}: a channel and a project opened are filled the same`);
  }
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, `the check ran to its end: ${error.stack ?? error}`);
} finally {
  await browser.close();
}
process.exit(end('paneloutlines'));
