// Several lines of an outline chosen at once (decision 0203), on the demo's Lessons in grid iron: a plain press choosing
// one alone as before, Ctrl and a press adding and taking away, Shift and a press the lines between in the order drawn;
// Shift and the arrows growing and shrinking, Ctrl and the arrows keeping the choice, Ctrl+Space, Ctrl+A and Esc, Esc
// again left to what it did; a plain arrow, Home or End ending a choice of several, among pictures too (decision 0216);
// the lines chosen on the look's second grey and never the accent, each saying so; Alt and an
// arrow moving them together, a drag carrying them with its ghost saying how many, the source told once with the ids in
// order, one refused and said; a chosen line's menu for the whole choice; Enter opening the one; an outline that does not
// ask choosing one as it always has. The shot `outline-several`, the panel mid-drag.
//
//   node test/outlineseveral.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
const { said, end } = reporter();
const pictures = baselines('outlineseveral', said);
const browser = await launch();
const panel = '.mg-view:not([hidden]) [data-side="lessons"]';

try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, colorScheme: 'dark' });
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
  await palette('Open view: Lessons');
  await viewOpened(page);
  await page.waitForSelector(`${panel} .mg-outline-line`);

  const line = (id) => page.locator(`${panel} .mg-outline-line[data-line="${id}"]`);
  const status = () => page.locator('.mg-view:not([hidden]) .demo-lessons-chosen').textContent();
  const told = async (words) => {
    await page.waitForFunction((words) => document.querySelector('.mg-view:not([hidden]) .demo-lessons-chosen')?.textContent === words, words, { timeout: 3000 }).catch(() => {});
    return status();
  };
  const marks = () =>
    page.evaluate((panel) => {
      const lines = [...document.querySelectorAll(`${panel} .mg-outline-line`)];
      return {
        selected: lines.filter((one) => one.getAttribute('aria-selected') === 'true').map((one) => one.dataset.line).join(' '),
        chosen: lines.filter((one) => one.hasAttribute('data-chosen')).map((one) => one.dataset.line).join(' '),
        order: lines.map((one) => `${'  '.repeat(Number(one.getAttribute('aria-level')) - 1)}${one.dataset.line}`),
      };
    }, panel);
  const moves = () => page.evaluate(() => window.moonglassLessons.told.map((one) => `${one.ids.join(',')}→${one.parent}@${one.index}`));

  const tree = await page.locator(`${panel} .mg-outline-tree`).getAttribute('aria-multiselectable');
  said(tree === 'true', `the tree says it chooses several (aria-multiselectable ${tree})`);

  // A plain press chooses one alone, drawn as the line lit always was.
  await line('what-is-a-gpu').click();
  const one = await marks();
  said((await told('Chosen: What a GPU is')) === 'Chosen: What a GPU is' && one.selected === 'what-is-a-gpu' && one.chosen === '', `a plain press chooses one alone, as before (${await status()}; selected ${one.selected}, drawn as several: ${one.chosen || 'none'})`);
  const opened = await page.evaluate(() => [...document.querySelectorAll('.mg-toast-text')].some((one) => one.textContent === 'What a GPU is: opened'));
  said(opened, 'and opens it, as before');

  // Ctrl and a press adds one, and takes it away again; Shift chooses the lines between, in the order they are drawn.
  await line('threads').click({ modifiers: ['Control'] });
  const two = await told('Chosen: What a GPU is, Threads and warps');
  const drawn = await marks();
  said(two === 'Chosen: What a GPU is, Threads and warps' && drawn.chosen === 'what-is-a-gpu threads' && drawn.selected === 'what-is-a-gpu threads', `Ctrl and a press adds one (${two}), each chosen saying so (${drawn.selected})`);
  const ground = await page.evaluate((panel) => {
    const chosen = document.querySelector(`${panel} .mg-outline-line[data-chosen]`);
    const root = getComputedStyle(document.documentElement);
    const own = getComputedStyle(chosen);
    const probe = (value) => {
      const one = document.createElement('i');
      one.style.color = value;
      document.body.append(one);
      const out = getComputedStyle(one).color;
      one.remove();
      return out;
    };
    return { over: probe(own.getPropertyValue('--mg-outline-over').trim()), grey: probe(root.getPropertyValue('--mg-raised-solid').trim()), accent: probe(root.getPropertyValue('--mg-accent').trim()), image: own.backgroundImage.includes('gradient') };
  }, panel);
  said(ground.over === ground.grey && ground.over !== ground.accent && ground.image, `the lines chosen stand on the look's second grey (${ground.over}), never the accent (${ground.accent})`);
  await line('threads').click({ modifiers: ['Control'] });
  said((await told('Chosen: What a GPU is')) === 'Chosen: What a GPU is', `Ctrl and a press on one chosen takes it away (${await status()})`);
  await line('threads').click({ modifiers: ['Control'] });
  await line('matmul').click({ modifiers: ['Shift'] });
  said((await told('Chosen: Threads and warps, Memory and its levels, A matrix multiplied')) === 'Chosen: Threads and warps, Memory and its levels, A matrix multiplied', `Shift and a press chooses from the last chosen to it, in the order drawn (${await status()})`);

  // Esc lets the choice go to the line with the keyboard; Esc again is the page's.
  await page.keyboard.press('Escape');
  const gone = await told('Chosen: A matrix multiplied');
  const kept = await page.evaluate(() => document.activeElement?.dataset.line);
  said(gone === 'Chosen: A matrix multiplied' && kept === 'matmul' && (await marks()).chosen === '', `Esc lets the choice go, the line with the keyboard left (${gone}, keyboard on ${kept})`);

  // Shift and the arrows grow and shrink from the line with the keyboard; Ctrl and an arrow keep the choice; Ctrl+Space.
  await line('first-shader').click();
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  const grown = await told('Chosen: A first shader, Threads and warps, Memory and its levels');
  await page.keyboard.press('Shift+ArrowUp');
  const shrunk = await told('Chosen: A first shader, Threads and warps');
  said(grown === 'Chosen: A first shader, Threads and warps, Memory and its levels' && shrunk === 'Chosen: A first shader, Threads and warps', `Shift and ↓ grows the choice (${grown}), Shift and ↑ shrinks it (${shrunk})`);
  await page.keyboard.press('Control+ArrowDown');
  await page.keyboard.press('Control+ArrowDown');
  await page.keyboard.press('Control+Space');
  const added = await told('Chosen: A first shader, Threads and warps, A matrix multiplied');
  await page.keyboard.press('Control+Space');
  const taken = await told('Chosen: A first shader, Threads and warps');
  said(added === 'Chosen: A first shader, Threads and warps, A matrix multiplied' && taken === 'Chosen: A first shader, Threads and warps', `a choice of several stays as Ctrl and the arrows move; Ctrl+Space adds the line with the keyboard and takes it away (${added})`);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+ArrowUp');
  await page.keyboard.press('Control+ArrowUp');
  await page.keyboard.press('Control+Space');
  said((await told('Chosen: Threads and warps, A matrix multiplied')) === 'Chosen: Threads and warps, A matrix multiplied', `Ctrl and the arrows move the keyboard keeping a choice of one, and Ctrl+Space adds another apart (${await status()})`);
  await page.keyboard.press('Control+a');
  const all = await page.evaluate((panel) => document.querySelectorAll(`${panel} .mg-outline-line[aria-selected="true"]`).length, panel);
  const lines = await page.evaluate((panel) => document.querySelectorAll(`${panel} .mg-outline-line`).length, panel);
  said(all === lines && lines === 10, `Ctrl+A chooses every line of the panel (${all} of ${lines})`);
  await page.keyboard.press('Escape');
  const before = await page.evaluate(() => document.activeElement?.dataset.line);
  await page.keyboard.press('Escape');
  said((await page.evaluate(() => document.activeElement?.dataset.line)) === before && (await marks()).chosen === '', 'Esc again with nothing of several leaves the outline as it was');

  // A plain arrow, Home or End ends a choice of several: the line gone to alone is chosen, and the app is told of it once.
  // Where the key has no line to go to at either end, the line with the keyboard is left; folding and Shift keep the choice.
  const names = { gpu: 'Road to the GPU', 'what-is-a-gpu': 'What a GPU is', 'first-shader': 'A first shader', threads: 'Threads and warps', memory: 'Memory and its levels', beginner: 'Beginner', setup: 'Setting up', 'old-notes': 'Old notes' };
  const chosenSaid = (...ids) => `Chosen: ${ids.map((id) => names[id]).join(', ')}`;
  const after = async (a, b, keys, want, on, what) => {
    await line(a).click();
    await line(b).click({ modifiers: ['Control'] });
    await told(chosenSaid(a, b));
    await page.evaluate(() => {
      const count = { n: 0 };
      const watch = new MutationObserver(() => (count.n += 1));
      watch.observe(document.querySelector('.mg-view:not([hidden]) .demo-lessons-chosen'), { childList: true, characterData: true, subtree: true });
      window.tellings = { count, watch };
    });
    for (const key of keys) await page.keyboard.press(key);
    await viewOpened(page);
    const now = await told(chosenSaid(...want));
    const keyboard = await page.evaluate(() => document.activeElement?.dataset.line);
    const times = await page.evaluate(() => (window.tellings.watch.disconnect(), window.tellings.count.n));
    const changes = want.join() === [a, b].join() ? 0 : 1;
    said(now === chosenSaid(...want) && keyboard === on && times === changes, `${what} (${now}; keyboard on ${keyboard}; told ${times} times)`);
  };
  const pair = ['what-is-a-gpu', 'threads'];
  await after(...pair, ['ArrowDown'], ['memory'], 'memory', '↓ ends the choice, only the next line chosen');
  await after(...pair, ['ArrowUp'], ['first-shader'], 'first-shader', '↑ ends the choice');
  await after(...pair, ['Home'], ['gpu'], 'gpu', 'Home ends the choice');
  await after(...pair, ['End'], ['old-notes'], 'old-notes', 'End ends the choice');
  await after(...pair, ['ArrowLeft'], ['gpu'], 'gpu', '← gone to the line over its own ends the choice');
  await after('threads', 'beginner', ['ArrowRight'], ['setup'], 'setup', '→ gone into an open branch ends the choice');
  await after('threads', 'beginner', ['ArrowLeft'], ['threads', 'beginner'], 'beginner', '← that only folds a branch keeps the choice');
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector(`${panel} .mg-outline-line[data-line="setup"]`);
  await after('threads', 'old-notes', ['ArrowDown'], ['old-notes'], 'old-notes', '↓ at the last line ends the choice, leaving the line with the keyboard');
  await after(...pair, ['Shift+End'], pair, 'old-notes', 'Shift and End move the keyboard and keep the choice');
  await page.keyboard.press('Escape');

  // Alt and an arrow move the lines chosen together, the source told once with them in their drawn order.
  await line('threads').click();
  await page.keyboard.press('Shift+ArrowDown');
  await told('Chosen: Threads and warps, Memory and its levels');
  const was = (await moves()).length;
  await page.keyboard.press('Alt+ArrowUp');
  await page.waitForFunction((panel) => [...document.querySelectorAll(`${panel} .mg-outline-line`)].map((one) => one.dataset.line).slice(1, 5).join(' ') === 'what-is-a-gpu threads memory first-shader', panel, { timeout: 3000 }).catch(() => {});
  const up = await marks();
  const toldUp = (await moves()).slice(was);
  said(up.order.slice(1, 5).join(',') === '  what-is-a-gpu,  threads,  memory,  first-shader' && toldUp.join(' | ') === 'threads,memory→gpu@1' && up.chosen === 'threads memory', `Alt and ↑ moves the two together above the lesson before them, told once (${toldUp.join(' | ')}), still chosen`);
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForFunction((panel) => [...document.querySelectorAll(`${panel} .mg-outline-line`)].map((one) => one.dataset.line).slice(1, 5).join(' ') === 'what-is-a-gpu first-shader threads memory', panel, { timeout: 3000 }).catch(() => {});
  said((await marks()).order.slice(1, 5).join(',') === '  what-is-a-gpu,  first-shader,  threads,  memory', 'Alt and ↓ moves them back');

  // A chosen line's menu is the app's for the whole choice.
  await page.keyboard.press('Shift+F10');
  await page.waitForSelector('.mg-menu .mg-menu-item', { timeout: 3000 });
  const items = await page.locator('.mg-menu .mg-menu-item').allTextContents();
  said(items.some((one) => one.includes('Move 2 lessons to Beginner')), `a chosen line's menu acts on the whole choice (${items.join(', ')})`);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.mg-menu', { state: 'detached', timeout: 3000 }).catch(() => {});
  said((await marks()).chosen === 'threads memory', 'Esc closes the menu and keeps the choice');

  // A drag of a chosen line carries them all, its ghost saying how many; let go, the source is told once.
  await line('what-is-a-gpu').click();
  await line('first-shader').click({ modifiers: ['Control'] });
  await told('Chosen: What a GPU is, A first shader');
  const from = await line('first-shader').boundingBox();
  const into = await line('beginner').boundingBox();
  await page.mouse.move(from.x + 40, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(into.x + 60, into.y + into.height / 2, { steps: 8 });
  await page.waitForFunction((panel) => document.querySelector(`${panel} .mg-outline-line[data-line="beginner"]`)?.dataset.drop === 'inside', panel, { timeout: 3000 }).catch(() => {});
  const ghost = await page.locator('.mg-outline-ghost').textContent();
  const faded = await page.evaluate((panel) => [...document.querySelectorAll(`${panel} .mg-outline-dragged`)].map((one) => one.dataset.line).join(' '), panel);
  said(ghost === '2 lessons' && faded === 'what-is-a-gpu first-shader' && (await line('beginner').getAttribute('data-drop')) === 'inside', `a drag carries both, its ghost saying "${ghost}", each carried faded (${faded}), the line where they land drawn`);
  await pictures.look(page, 'outline-several', { clip: await page.locator(panel).boundingBox() });
  const dragged = (await moves()).length;
  await page.mouse.up();
  await page.waitForFunction((panel) => [...document.querySelectorAll(`${panel} .mg-outline-line`)].map((one) => one.dataset.line).join(' ').includes('beginner setup what-is-a-gpu first-shader'), panel, { timeout: 3000 }).catch(() => {});
  const landed = await marks();
  const toldDrag = (await moves()).slice(dragged);
  said(landed.order.join(',').includes('beginner,  setup,  what-is-a-gpu,  first-shader') && toldDrag.join(' | ') === 'what-is-a-gpu,first-shader→beginner@1', `let go, they land inside together in their drawn order, the source told once (${toldDrag.join(' | ')})`);

  // One the source refuses is said, and nothing moves.
  const shape = landed.order.join(',');
  const fromAgain = await line('first-shader').boundingBox();
  const archive = await line('archive').boundingBox();
  await page.mouse.move(fromAgain.x + 40, fromAgain.y + fromAgain.height / 2);
  await page.mouse.down();
  await page.mouse.move(archive.x + 60, archive.y + archive.height / 2, { steps: 8 });
  await page.waitForFunction((panel) => document.querySelector(`${panel} .mg-outline-line[data-line="archive"]`)?.dataset.drop === 'inside', panel, { timeout: 3000 }).catch(() => {});
  await page.mouse.up();
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast-text')].some((one) => one.textContent.startsWith('The Archive is read only')), null, { timeout: 3000 }).catch(() => {});
  const refused = await page.evaluate(() => [...document.querySelectorAll('.mg-toast-text')].map((one) => one.textContent).find((one) => one.startsWith('The Archive')) ?? null);
  said(refused !== null && (await marks()).order.join(',') === shape, `a move of several the source refuses is said (${refused}), and nothing moves`);

  // The sentence over the tree goes at the next key or press, with several lines chosen too.
  const sentence = page.locator(`${panel} .mg-outline-said`);
  await page.keyboard.press('Shift+ArrowUp');
  said(!(await sentence.isVisible()), 'a key that chooses more lines clears the refusal');
  await page.keyboard.press('Escape');
  await line('what-is-a-gpu').click();
  await line('first-shader').click({ modifiers: ['Control'] });
  await page.mouse.move(fromAgain.x + 40, fromAgain.y + fromAgain.height / 2);
  await page.mouse.down();
  await page.mouse.move(archive.x + 60, archive.y + archive.height / 2, { steps: 8 });
  await page.waitForFunction((panel) => document.querySelector(`${panel} .mg-outline-line[data-line="archive"]`)?.dataset.drop === 'inside', panel, { timeout: 3000 }).catch(() => {});
  await page.mouse.up();
  await sentence.waitFor({ timeout: 3000 });
  await line('threads').click({ modifiers: ['Control'] });
  const after3 = (await marks()).chosen;
  said(!(await sentence.isVisible()) && after3.split(' ').includes('threads'), `a Ctrl press clears it and chooses the line pressed (${after3})`);
  await page.keyboard.press('Escape');

  // Enter opens the one with the keyboard, whatever is chosen.
  await line('first-shader').focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast-text')].some((one) => one.textContent === 'A first shader: opened'), null, { timeout: 3000 }).catch(() => {});
  said(await page.evaluate(() => [...document.querySelectorAll('.mg-toast-text')].some((one) => one.textContent === 'A first shader: opened')), 'Enter opens the one line with the keyboard');

  // The keys are the app's commands; an outline that does not ask chooses one as it always has.
  const listed = await page.evaluate(() => ['outline.choose-up', 'outline.choose-down', 'outline.choose', 'outline.choose-all', 'outline.choose-none', 'outline.keys-up', 'outline.keys-down'].filter((id) => !window.moonglassDemo.app.commands.get(id)));
  said(listed.length === 0, `the choice's keys are the app's commands (${listed.join(', ') || 'every one'})`);
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  // Pictures stand side by side and have their own arrows: the same rule among them. A choice there is made by the keys, and
  // is read as the app is told it.
  await palette('Open view: Docs with pictures');
  await viewOpened(page);
  const wide = '.mg-view:not([hidden]) [data-part="wide"]';
  const tile = (id) => page.locator(`${wide} [data-line="${id}"]`);
  const toldOf = async (words) => {
    await page.waitForFunction((words) => window.moonglassDocsChosen === words, words, { timeout: 3000 }).catch(() => {});
    return page.evaluate(() => window.moonglassDocsChosen);
  };
  await tile('booth').click({ position: { x: 30, y: 60 } });
  await page.keyboard.press('Shift+ArrowDown');
  const both = await toldOf('booth rim');
  await page.keyboard.press('ArrowLeft');
  const ended = await toldOf('booth');
  said(both === 'booth rim' && ended === 'booth', `among pictures a plain arrow ends a choice of several (${both}, then ${ended})`);
  await page.keyboard.press('Control+ArrowDown');
  await page.keyboard.press('ArrowRight');
  const followedTo = await toldOf('arch');
  said(followedTo === 'arch', `among pictures a choice of one follows the arrows (${followedTo})`);
  await palette('Open view: Lessons');
  await viewOpened(page);

  await page.keyboard.press('Alt+s');
  await page.waitForSelector('.mg-outline[data-label="Pages"] .mg-outline-line');
  const pages = '.mg-outline[data-label="Pages"]';
  const plain = await page.evaluate((pages) => ({ several: document.querySelector(pages).hasAttribute('data-several'), multi: document.querySelector(`${pages} .mg-outline-tree`).hasAttribute('aria-multiselectable') }), pages);
  await page.locator(`${pages} .mg-outline-line`).nth(0).click();
  await page.locator(`${pages} .mg-outline-line`).nth(1).click({ modifiers: ['Control'] });
  const alone = await page.evaluate((pages) => document.querySelectorAll(`${pages} .mg-outline-line[aria-selected="true"]`).length, pages);
  said(!plain.several && !plain.multi && alone === 1, `an outline that does not ask chooses one line as before (${alone} chosen after Ctrl and a press)`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('outlineseveral'));
