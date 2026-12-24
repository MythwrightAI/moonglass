// The Mentions (moonglass-126, M8), measured as Mythwright's client draws a mention (`mentioned.css`, `bookmarks.css`):
// somebody named with `@` as the words in their own ink underlined 1 px in the strong line 0.2em under them; a page and a
// card as chips 5 px in on the raised grey, pointed at too (decision 0198), with a line inside the edge, a 14 px icon 4 px before a title at 500 over a
// 1 px rule. In a message's words and in a field's value alike. By the keys: Tab reaches each, a person's card shown with
// the keyboard and put away by Esc, a page's and a card's chip opened by Enter and by Space; by the pointer: the card
// shown as a name is pointed at, a chip pressed. Links the app draws: `@[words](address)` its chip with no `@` left, a library's
// link with its mark before it (gap 310). At flat the same. The shot `mention-chips`.
//
//   node test/mentions.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('mentions', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-mentions';

async function open(tier) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, colorScheme: 'dark' });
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
  await palette('Open view: Mentions');
  await viewOpened(page, { letGo: true });
  await page.waitForSelector(`${view} .mg-mention-chip`);
  await page.waitForSelector(`${view} .mg-mention-card`, { state: 'detached', timeout: 5000 });
  return { page, errors };
}

const toast = (page, words) => page.waitForFunction((words) => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes(words)), words, { timeout: 5000 }).then(() => true, () => false);

for (const tier of ['grid-iron', 'flat']) {
  const { page, errors } = await open(tier === 'flat' ? 'flat' : 'full');
  try {
    const measured = await page.evaluate((view) => {
      const style = (one) => getComputedStyle(one);
      const person = document.querySelector(`${view} .mg-prose .mg-mentioned[data-kind="person"]`);
      const agent = document.querySelector(`${view} .mg-prose .mg-mentioned[data-kind="agent"]`);
      const chip = document.querySelector(`${view} .mg-prose .mg-mention-chip[data-kind="page"]`);
      const card = document.querySelector(`${view} .mg-prose .mg-mention-chip[data-kind="card"]`);
      const icon = chip.querySelector('.mg-mention-icon').getBoundingClientRect();
      const title = chip.querySelector('.mg-mention-title');
      const words = person.closest('p');
      return {
        person: { text: person.textContent, line: style(person).textDecorationLine, thick: style(person).textDecorationThickness, offset: style(person).textUnderlineOffset, decoration: style(person).textDecorationColor, strong: style(document.querySelector(view)).getPropertyValue('--mg-line-strong').trim(), colour: style(person).color, words: style(words).color },
        agent: agent?.textContent,
        chip: { pad: `${style(chip).paddingLeft} ${style(chip).paddingRight}`, gap: style(chip).columnGap, icon: `${icon.width}x${icon.height}`, weight: style(title).fontWeight, rule: style(title).borderBottomWidth, title: title.textContent, inset: style(chip).boxShadow.includes('inset') },
        card: card?.textContent,
        field: [...document.querySelectorAll(`${view} .demo-mentions-value > .mg-mention-at > *:first-child`)].map((one) => one.className).join(' '),
      };
    }, view);
    const p = measured.person;
    said(p.text === '@ada' && p.line === 'underline' && p.thick === '1px' && Math.abs(parseFloat(p.offset) - 0.2 * 13) < 0.6 && p.colour === p.words && measured.agent === '@builder', `${tier}: a person and an agent named with @ are their words in the words' ink underlined 1 px, ${p.offset} under them (${p.text}, ${measured.agent})`);
    const c = measured.chip;
    said(c.pad === '5px 5px' && c.gap === '4px' && c.icon === '14x14' && c.weight === '500' && c.rule === '1px' && c.inset && c.title === 'Paint booths' && measured.card === 'shop-7', `${tier}: a page and a card are chips 5 px in, a 14 px icon 4 px before a title at 500 over a 1 px rule, a line inside the edge (${c.title}, ${measured.card})`);
    // Its ground is the raised grey, pointed at as at rest: the rule under its title is then in the words' ink (decision 0198),
    // for a page and a card in a message and a card in a field alike (moonglass-179).
    for (const [where, selector] of [
      ['a page in a message', '.mg-prose .mg-mention-chip[data-kind="page"]'],
      ['a card in a message', '.mg-prose .mg-mention-chip[data-kind="card"]'],
      ['a card in a field', '.demo-mentions-value .mg-mention-chip[data-kind="card"]'],
    ]) {
      const chipAt = `${view} ${selector}`;
      const grounds = () =>
        page.evaluate((chipAt) => {
          const chip = document.querySelector(chipAt);
          const ink = (value) => {
            const probe = document.createElement('span');
            probe.style.background = value;
            chip.parentElement.append(probe);
            const said = getComputedStyle(probe).backgroundColor;
            probe.remove();
            return said;
          };
          return { now: getComputedStyle(chip).backgroundColor, raised: ink('var(--mg-raised-solid)'), words: ink('var(--mg-text)'), rule: getComputedStyle(chip.querySelector('.mg-mention-title')).borderBottomColor };
        }, chipAt);
      const rest = await grounds();
      await page.hover(chipAt);
      await page.waitForFunction((chipAt) => document.querySelector(chipAt).matches(':hover'), chipAt, { timeout: 3000 });
      const pointedAt = await grounds();
      await page.mouse.move(2, 2);
      await page.waitForSelector(`${view} .mg-mention-card`, { state: 'detached', timeout: 5000 });
      said(rest.now === rest.raised && pointedAt.now === rest.now && rest.rule !== rest.words && pointedAt.rule === pointedAt.words, `${tier}: ${where} stays on the raised grey as it is pointed at (${pointedAt.now}), the rule under its title then in the words' ink (${pointedAt.rule})`);
    }
    said(measured.field === 'mg-mentioned mg-mention-chip', `${tier}: a field's value draws a person and a card alike`);
    // Links the app draws (gap 310): `@[words](address)` its chip, the `@` gone with it; a library's link its mark before it.
    const linked = await page.evaluate((view) => {
      const words = document.querySelector(`${view} .demo-mentions-links`);
      const chip = words.querySelector('.mg-prose-link[data-mention] .mg-mention-chip[data-kind="page"]');
      const library = words.querySelector('.demo-library-link');
      return { text: words.textContent, chip: chip?.querySelector('.mg-mention-title')?.textContent, icon: Boolean(chip?.querySelector('.mg-mention-icon svg')), links: [...words.querySelectorAll('a')].map((one) => one.getAttribute('href')), mark: library?.firstElementChild?.tagName.toLowerCase(), library: library?.querySelector('a')?.textContent };
    }, view);
    said(linked.chip === 'Kestrel Drives, prices for 2027' && linked.icon && !linked.text.includes('@') && linked.links.join() === '/library/guides' && linked.mark === 'svg' && linked.library === 'the Guides', `${tier}: a page outside written @[words](address) is the app's chip with no @ left (${linked.chip}), and the library's link has its mark before it (${linked.library})`);
    if (tier === 'grid-iron') await pictures.look(page, 'mention-chips', { clip: await page.locator(view).boundingBox() });

    // By the keys: Tab to the person, the card shown with the keyboard, Esc putting it away; Tab on to the page, Enter.
    await page.focus(`${view} .mg-prose .mg-mentioned[data-kind="person"]`);
    const cardShown = await page.waitForSelector(`${view} .mg-prose .mg-mention-card:has-text("Ada Quarry")`, { timeout: 3000 }).then(() => true, () => false);
    await page.keyboard.press('Escape');
    const cardGone = await page.waitForSelector(`${view} .mg-prose .mg-mention-card`, { state: 'detached', timeout: 3000 }).then(() => true, () => false);
    said(cardShown && cardGone, `${tier}: a person with the keyboard shows their card, and Esc puts it away`);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const onPage = await page.evaluate(() => document.activeElement?.dataset.kind);
    await page.keyboard.press('Enter');
    const opened = await toast(page, 'Paint booths: opened');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    const spaced = await toast(page, 'shop-7: opened');
    said(onPage === 'page' && opened && spaced, `${tier}: Tab goes on through the agent to the page's chip, Enter opens it, and Space the card's`);

    // By the pointer: a name pointed at shows its card; a chip pressed opens it.
    await page.evaluate(() => document.activeElement?.blur());
    await page.hover(`${view} .mg-prose .mg-mentioned[data-kind="agent"]`);
    const pointed = await page.waitForSelector(`${view} .mg-prose .mg-mention-card:has-text("an agent")`, { timeout: 3000 }).then(() => true, () => false);
    await page.mouse.move(2, 2);
    await page.click(`${view} .demo-mentions-value .mg-mention-chip`);
    said(pointed && (await toast(page, 'shop-7: opened')), `${tier}: an agent pointed at shows its card, and a field's chip pressed opens its card`);
    await page.click(`${view} .demo-mentions-links .mg-mention-chip`);
    said(await toast(page, 'Kestrel Drives, prices for 2027: opened'), `${tier}: the chip of a page outside pressed is opened the app's way`);
    said(errors.length === 0, `${tier}: no error${errors.length ? `: ${errors.join('; ')}` : ''}`);
  } catch (error) {
    said(false, `${tier}: the check ran to its end: ${error.stack ?? error}`);
  } finally {
    await page.close();
  }
}
await browser.close();
process.exit(end('mentions'));
