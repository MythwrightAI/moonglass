// The Long choices in grid iron (moonglass-89): a ChoiceList as Mythwright's decide grid draws its choices, measured
// beside it (its stylesheet over its markup, on a page's words at 15 px on 1.55): three a row of pills 24 px tall 12 px
// in, in a box 2 px in with the line's edge on the raised ground, the one chosen on the page's ground in the text's ink;
// eight two columns 704 px wide, each 28 px tall 2 by 10 px in with its number 15.4 px wide at 11 px in the faint ink;
// forty in five groups as five sections under their headings, three columns, each folded past six with "2 more", several
// chosen; sixty with a find box narrowing them as words are typed, ↓ and → along them, Enter, the numbers, the arrows
// across the groups, Esc emptying the box, one that may not be pressed, nothing found said; the same at every tier. The
// shot `long-choices`.
//
//   node test/longchoices.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('longchoices', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-longchoices';
const question = (title) => `${view} [data-question="${title}"]`;
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1100 }, colorScheme: 'dark' });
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
  await palette('Open view: Long choices');
  await viewOpened(page);
  await page.waitForSelector(`${question('What the editor is built on')} .mg-choice-pill`);

  const read = (title) =>
    page.evaluate((root) => {
      const box = document.querySelector(root);
      const probe = document.createElement('span');
      box.append(probe);
      const ink = (name) => ((probe.style.color = `var(${name})`), getComputedStyle(probe).color);
      const inks = { text: ink('--mg-text'), dim: ink('--mg-dim'), faint: ink('--mg-faint'), line: ink('--mg-line'), raised: ink('--mg-raised-solid'), bg: ink('--mg-bg') };
      probe.remove();
      const pills = box.querySelector('.mg-choice-pills') ?? box;
      const pillsStyle = getComputedStyle(pills);
      const buttons = [...box.querySelectorAll('.mg-choice-pill')];
      const key = box.querySelector('.mg-choice-key');
      const words = box.querySelector('.mg-choice-pill-words');
      return {
        inks,
        box: { width: pills.getBoundingClientRect().width, pad: pillsStyle.padding, edge: pillsStyle.borderTopWidth, edgeInk: pillsStyle.borderTopColor, ground: pillsStyle.backgroundColor, gap: pillsStyle.rowGap, columns: pillsStyle.display === 'grid' ? pillsStyle.gridTemplateColumns.split(' ').length : 0 },
        buttons: buttons.map((one) => {
          const style = getComputedStyle(one);
          const at = one.getBoundingClientRect();
          return { name: one.querySelector('.mg-choice-pill-words').textContent, width: at.width, height: at.height, left: at.left, pad: style.padding, ground: style.backgroundColor, ink: style.color, on: one.getAttribute('aria-checked') === 'true', role: one.getAttribute('role'), stop: one.tabIndex === 0, key: one.querySelector('.mg-choice-key')?.textContent ?? null };
        }),
        key: key ? { width: key.getBoundingClientRect().width, size: getComputedStyle(key).fontSize, ink: getComputedStyle(key).color, edge: getComputedStyle(key).borderTopWidth } : null,
        wordsLeft: words ? words.getBoundingClientRect().left - buttons[0].getBoundingClientRect().left : null,
        size: words ? getComputedStyle(words).fontSize : null,
        heads: [...box.querySelectorAll('.mg-choice-head')].map((one) => one.firstChild.textContent),
        more: [...box.querySelectorAll('.mg-choice-more')].map((one) => one.textContent),
        find: !!box.querySelector('.mg-choice-find'),
        none: box.querySelector('.mg-choice-none')?.textContent ?? null,
        focused: document.activeElement?.closest?.(root) ? (document.activeElement.querySelector?.('.mg-choice-pill-words')?.textContent ?? document.activeElement.className) : null,
      };
    }, question(title));
  const toasted = (words) => page.waitForFunction((words) => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes(words)), words, { timeout: 3000 }).then(() => true, () => false);

  // Three: a row of pills.
  const three = await read('Ship it today?');
  said(three.box.pad === '2px' && three.box.edge === '1px' && three.box.edgeInk === three.inks.line && three.box.ground === three.inks.raised && three.box.gap === '2px', `three in a box 2 px in, its edge ${three.box.edge} in the line's colour on the raised ground (${three.box.ground})`);
  said(three.box.columns === 0 && three.buttons.every((one) => near(one.height, 24) && one.pad === '0px 12px') && three.key === null, `a row of pills ${three.buttons[0].height} px tall, ${three.buttons[0].pad} in, no numbers (as Mythwright's, 24 and 0 12)`);
  const yes = three.buttons.find((one) => one.on);
  said(yes?.name === 'Yes' && yes.ground === three.inks.bg && yes.ink === three.inks.text && three.buttons.filter((one) => !one.on).every((one) => one.ink === three.inks.dim), 'the one chosen on the page\'s ground in the text\'s ink, the others dim');

  // Eight: a grid of two columns.
  const eight = await read('Which wood?');
  said(eight.box.columns === 2 && near(eight.box.width, 704) && eight.buttons.every((one) => near(one.width, 348) && near(one.height, 28) && one.pad === '2px 10px'), `eight in two columns ${eight.box.width} px wide, each ${eight.buttons[0].width} by ${eight.buttons[0].height} px, ${eight.buttons[0].pad} in (as Mythwright's, 704, 348 by 28)`);
  said(eight.key && near(eight.key.width, 15.39) && eight.key.size === '11px' && eight.key.ink === eight.inks.faint && eight.key.edge === '0px' && near(eight.wordsLeft, 33.39) && eight.size === '15px', `a number ${eight.key?.width.toFixed(2)} px wide at ${eight.key?.size} in the faint ink before the words ${eight.wordsLeft.toFixed(2)} px in, at the page's ${eight.size} (as Mythwright's, 15.39 and 33.39)`);
  said(eight.buttons.map((one) => one.key).join('') === '12345678' && eight.buttons.map((one) => one.role).every((one) => one === 'radio'), 'each numbered 1 to 8, one of them chosen');
  // The keys: Tab comes in on the one chosen; ↓ a row down; a number presses its choice.
  await page.focus(`${question('Which wood?')} .mg-choice-pill[tabindex="0"]`);
  said((await read('Which wood?')).focused === 'Ash', 'Tab comes in on the one chosen (Ash)');
  await page.keyboard.press('ArrowDown');
  said((await read('Which wood?')).focused === 'Birch', '↓ goes a row down (Birch)');
  await page.keyboard.press('5');
  said((await toasted('Which wood?: Maple')) && (await read('Which wood?')).buttons.find((one) => one.on)?.name === 'Maple' && (await read('Which wood?')).focused === 'Maple', '5 presses Maple and takes the keyboard to it');
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  said((await toasted('Which wood?: Walnut')) && (await read('Which wood?')).buttons.find((one) => one.on)?.name === 'Walnut', '→ and Enter press Walnut');

  // Forty in five groups, several chosen.
  const forty = await read('What the car is made of');
  said(forty.heads.join(', ') === 'Colour, Size, Finish, Wheels, Trim' && forty.box.columns === 3, `forty in five sections under their headings (${forty.heads.join(', ')}), three columns`);
  said(forty.buttons.length === 30 && forty.more.join() === '2 more,2 more,2 more,2 more,2 more' && forty.find, `each folded past six with "2 more" (${forty.buttons.length} shown), a find box over them`);
  said(forty.buttons.every((one) => one.role === 'checkbox') && forty.buttons.filter((one) => one.on).map((one) => one.name).join() === 'Moss,Black', `several may be chosen (${forty.buttons.filter((one) => one.on).map((one) => one.name).join(', ')})`);
  // Its question shot from its top as far as the view shows it.
  await page.evaluate((root) => document.querySelector(root).scrollIntoView({ block: 'start' }), question('What the car is made of'));
  const box = await page.locator(question('What the car is made of')).boundingBox();
  const room = await page.locator(view).boundingBox();
  await page.mouse.move(10, 1090);
  await pictures.look(page, 'long-choices', { clip: { x: Math.floor(box.x), y: Math.floor(box.y), width: Math.ceil(box.width), height: Math.floor(Math.min(box.y + box.height, room.y + room.height) - box.y) } });
  await page.click(`${question('What the car is made of')} [data-choice="colour-rust"]`);
  said((await toasted('Moss, Rust, Black (Rust pressed)')) && (await read('What the car is made of')).buttons.filter((one) => one.on).map((one) => one.name).join() === 'Moss,Rust,Black', 'a press puts Rust on beside Moss and Black');
  await page.click(`${question('What the car is made of')} .mg-choice-group[data-group="Size"] .mg-choice-more`);
  const opened = await read('What the car is made of');
  said(opened.buttons.length === 32 && opened.more.length === 4 && opened.focused === 'Long', `"2 more" opens Size whole (${opened.buttons.length} shown), the first opened with the keyboard (${opened.focused})`);
  await page.click(`${question('What the car is made of')} .mg-choice-find`);
  await page.keyboard.type('wheels');
  await page.waitForFunction((root) => document.querySelectorAll(`${root} .mg-choice-group`).length === 1, question('What the car is made of'), { timeout: 3000 }).catch(() => {});
  const wheels = await read('What the car is made of');
  said(wheels.heads.join() === 'Wheels' && wheels.buttons.length === 8 && wheels.more.length === 0, `typing narrows them to the Wheels, unfolded (${wheels.buttons.length})`);
  await page.keyboard.press('Escape');
  said((await read('What the car is made of')).buttons.length === 32, 'Esc empties the box and every group is back as it was');

  // Sixty with a find box.
  const sixty = await read('What the editor is built on');
  said(sixty.find && sixty.heads.length === 6 && sixty.buttons.length === 36, `sixty in six groups, ${sixty.buttons.length} shown, a find box over them`);
  // Across the groups: ↓ from Languages' last row goes into Ways to draw.
  await page.focus(`${question('What the editor is built on')} .mg-choice-pill[data-at="4"]`);
  await page.keyboard.press('ArrowDown');
  said((await read('What the editor is built on')).focused === 'Canvas 2D', `↓ from Languages' last row goes into Ways to draw at the same column (${(await read('What the editor is built on')).focused})`);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  said((await page.evaluate((root) => document.activeElement === document.querySelector(`${root} .mg-choice-find`), question('What the editor is built on'))), '↑ from the first row goes up into the find box');
  await page.keyboard.type('web');
  await page.waitForFunction((root) => document.querySelectorAll(`${root} .mg-choice-pill`).length === 2, question('What the editor is built on'), { timeout: 3000 }).catch(() => {});
  const web = await read('What the editor is built on');
  said(web.buttons.map((one) => one.name).join() === 'WebGL2,WebGPU' && web.heads.join() === 'Ways to draw', `"web" narrows them to ${web.buttons.map((one) => one.name).join(', ')} under their heading`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  said((await read('What the editor is built on')).focused === 'WebGPU', '↓ goes from the box into them and → along');
  await page.keyboard.press('Enter');
  said((await toasted('What the editor is built on: WebGPU')) && (await read('What the editor is built on')).buttons.find((one) => one.on)?.name === 'WebGPU', 'Enter presses WebGPU');
  await page.focus(`${question('What the editor is built on')} .mg-choice-find`);
  await page.keyboard.press('Escape');
  await page.keyboard.type('zig');
  await page.waitForFunction((root) => document.querySelectorAll(`${root} .mg-choice-pill`).length === 1, question('What the editor is built on'), { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('Enter');
  const zig = await read('What the editor is built on');
  said(zig.buttons[0]?.name === 'Zig' && !zig.buttons[0].on && zig.buttons[0].ink === zig.inks.faint && (await page.getAttribute(`${question('What the editor is built on')} [data-choice="languages-7"]`, 'aria-disabled')) === 'true', 'one that may not be pressed is faint and Enter leaves it unchosen');
  await page.focus(`${question('What the editor is built on')} .mg-choice-find`);
  await page.keyboard.press('Escape');
  await page.keyboard.type('nothing like it');
  await page.waitForSelector(`${question('What the editor is built on')} .mg-choice-none`, { timeout: 3000 }).catch(() => {});
  said((await read('What the editor is built on')).none === 'Nothing here says “nothing like it”.', 'nothing found is said');
  await page.keyboard.press('Escape');

  // Every tier draws it alike.
  const drawn = async () => {
    const one = await read('Which wood?');
    return one.buttons.map((it) => `${it.width.toFixed(1)}x${it.height.toFixed(1)}`).join() + one.box.ground;
  };
  const atFull = await drawn();
  const tiers = [];
  for (const tier of ['reduced', 'flat']) {
    await palette(`Tier: ${tier}`);
    await page.waitForFunction((tier) => document.documentElement.dataset.tier === tier, tier, { timeout: 3000 }).catch(() => {});
    tiers.push([tier, (await drawn()) === atFull]);
  }
  said(tiers.every((one) => one[1]), `drawn alike at full, reduced and flat (${tiers.map((one) => `${one[0]} ${one[1] ? 'alike' : 'other'}`).join(', ')})`);

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('longchoices'));
