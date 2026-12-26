// The Link cards (moonglass-178, decision 0195), measured as Mythwright's client draws a link alone on its line: a card 84 px
// tall at least on the panel's ground, its words 10 by 12 px in, the headline at 600 on 1.3 and what it says at 13 px on 1.4,
// two lines of each at most, the site's 14 px icon and name with the day at the right at 12, the picture at the right 32% of
// the width; one with the least to say, one whose icon and picture fail, one with a long headline, one with an address no
// page may follow. At 460 px the picture over the words, 128 px tall, and at 461 beside them. The feed: one to a line at 639
// px, two at 640, each as tall as the one beside it, the one left alone half the width. In a page drawn by Prose and in a
// column. By the keys and the pointer: one stop of Tab each, Enter and a plain press told to the app, one with Ctrl or the
// middle button left to the browser (heard as it leaves the page, and stopped there). Nothing asked of any other machine. In grid iron dark and light, and at flat. The shots
// `link-cards` and `link-cards-narrow`.
//
//   node test/linkcards.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('linkcards', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-linkcards';
const part = (name) => `${view} > [data-part="${name}"]`;
const near = (a, b, by = 0.6) => Math.abs(a - b) <= by;

async function open(look, tier) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  const away = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // Nothing leaves this machine, a link followed into a tab of its own included: each is refused and counted.
  await page.context().route(
    (url) => /^https?:$/.test(url.protocol) && url.origin !== new URL(address).origin,
    (route) => {
      away.push(route.request().url());
      return route.abort();
    },
  );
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
  if (look === 'light') {
    await palette('Theme: light');
    await page.waitForFunction(() => document.documentElement.hasAttribute('data-light'));
  }
  await palette('Open view: Link cards');
  await viewOpened(page, { letGo: true });
  await page.waitForSelector(`${part('whole')} .mg-link-card`);
  // What fails has failed, and the first picture is drawn, before anything is measured.
  await page.waitForFunction((lost) => document.querySelector(`${lost} .mg-link-card-icon[data-plain]`) && !document.querySelector(`${lost} .mg-link-card-picture`), part('lost'), { timeout: 5000 });
  await page.waitForFunction((whole) => document.querySelector(`${whole} .mg-link-card-picture img`)?.complete, part('whole'), { timeout: 5000 });
  await page.mouse.move(2, 2);
  return { page, errors, away };
}

/** A card as it is drawn: its box, its words' places in it, its type and its inks. */
const measure = (page, at) =>
  page.evaluate((at) => {
    const card = document.querySelector(`${at} .mg-link-card`);
    const box = (one) => {
      if (!one) return null;
      const b = one.getBoundingClientRect();
      const c = card.getBoundingClientRect();
      return { x: b.x - c.x, y: b.y - c.y, width: b.width, height: b.height, right: c.right - b.right, bottom: c.bottom - b.bottom };
    };
    const style = (one) => getComputedStyle(one);
    const ink = (value) => {
      const probe = document.createElement('span');
      probe.style.color = value;
      card.append(probe);
      const said = style(probe).color;
      probe.remove();
      return said;
    };
    const of = (name) => card.querySelector(`.mg-link-card-${name}`);
    const title = of('title');
    const summary = of('summary');
    const lines = (one) => (one ? Math.round(one.getBoundingClientRect().height / parseFloat(style(one).lineHeight)) : 0);
    const img = of('icon').querySelector('img');
    return {
      tag: card.tagName,
      href: card.getAttribute('href'),
      rel: card.getAttribute('rel'),
      target: card.getAttribute('target'),
      box: box(card),
      words: box(of('words')),
      title: { ...box(title), weight: style(title).fontWeight, size: parseFloat(style(title).fontSize), around: parseFloat(style(card.parentElement).fontSize), line: parseFloat(style(title).lineHeight), lines: lines(title), cut: title.scrollHeight > title.clientHeight + 1 },
      summary: summary && { ...box(summary), size: parseFloat(style(summary).fontSize), line: parseFloat(style(summary).lineHeight), lines: lines(summary), ink: style(summary).color },
      foot: { ...box(of('foot')), size: parseFloat(style(of('foot')).fontSize), ink: style(of('foot')).color },
      icon: { ...box(of('icon')), plain: of('icon').hasAttribute('data-plain'), alt: img?.getAttribute('alt') ?? null, ring: style(of('icon'), '::before').content },
      site: { ...box(of('site')), cut: of('site').scrollWidth > of('site').clientWidth },
      day: of('day') && { ...box(of('day')), words: box(of('day')).x + parseFloat(style(of('day')).paddingLeft), iso: of('day').getAttribute('datetime'), figures: style(of('day')).fontVariantNumeric, cut: of('day').scrollWidth > of('day').clientWidth + 1 },
      picture: of('picture') && { ...box(of('picture')), alt: of('picture').querySelector('img').getAttribute('alt'), loading: of('picture').querySelector('img').getAttribute('loading'), fit: style(of('picture').querySelector('img')).objectFit },
      edge: { ink: style(card).borderTopColor, width: style(card).borderTopWidth, ground: style(card).backgroundColor, under: style(card).textDecorationLine },
      inks: { line: ink('var(--mg-line)'), strong: ink('var(--mg-line-strong)'), panel: ink('var(--mg-panel-solid)'), raised: ink('var(--mg-raised-solid)'), dim: ink('var(--mg-dim)'), faint: ink('var(--mg-faint)') },
      spans: [...card.querySelectorAll('*')].every((one) => ['SPAN', 'IMG', 'TIME'].includes(one.tagName)),
    };
  }, at);

const widen = (page, name, width) => page.evaluate(([at, width]) => new Promise((done) => {
  document.querySelector(at).style.width = `${width}px`;
  requestAnimationFrame(() => requestAnimationFrame(done));
}), [part(name), width]);

/** The feed's cards as boxes in the feed. */
const feed = (page, at) =>
  page.evaluate((at) => {
    const list = document.querySelector(`${at} .mg-link-feed-list`);
    const l = list.getBoundingClientRect();
    return {
      role: list.getAttribute('role'),
      label: list.getAttribute('aria-label'),
      width: l.width,
      items: [...list.children].map((one) => {
        const b = one.firstElementChild.getBoundingClientRect();
        return { role: one.getAttribute('role'), href: one.firstElementChild.getAttribute('href'), x: b.x - l.x, y: b.y - l.y, width: b.width, height: b.height, bottom: b.bottom - l.y };
      }),
    };
  }, at);

const toasts = (page) => page.evaluate(() => [...document.querySelectorAll('.mg-toast')].map((one) => one.textContent));
const toast = (page, words) => page.waitForFunction((words) => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes(words)), words, { timeout: 5000 }).then(() => true, () => false);

for (const [name, look, tier] of [['dark', 'dark', 'full'], ['light', 'light', 'full'], ['flat', 'dark', 'flat']]) {
  const { page, errors, away } = await open(look, tier);
  try {
    // A whole card.
    const whole = await measure(page, part('whole'));
    said(whole.tag === 'A' && whole.href === 'https://kestrel.example/prices' && whole.target === '_blank' && whole.rel === 'noopener noreferrer' && whole.spans, `${name}: a card is one real link to a tab of its own, spans and nothing else inside`);
    said(near(whole.box.width, 560) && whole.box.height >= 84 && whole.edge.width === '1px' && whole.edge.ink === whole.inks.line && whole.edge.ground === whole.inks.panel && whole.edge.under === 'none', `${name}: it fills its box, ${whole.box.height.toFixed(1)} px tall, a line of 1 px round the panel's ground, no underline`);
    said(near(whole.title.x, 13) && near(whole.title.y, 11) && whole.title.weight === '600' && near(whole.title.size, whole.title.around, 0.05) && near(whole.title.line, whole.title.size * 1.3, 0.05), `${name}: the headline 10 by 12 px in from the line, in the words' own size (${whole.title.size} px) at 600 on 1.3`);
    said(whole.summary.size === 13 && near(whole.summary.line, 18.2, 0.05) && whole.summary.ink === whole.inks.dim && near(whole.summary.y - whole.title.y - whole.title.height, 4), `${name}: what it says 4 px under, 13 px on 18.2 in the dim ink`);
    said(whole.foot.size === 12 && whole.foot.ink === whole.inks.faint && near(whole.foot.bottom, 11) && near(whole.icon.width, 14) && near(whole.icon.height, 14) && whole.icon.alt === '' && near(whole.site.x - whole.icon.x - whole.icon.width, 6), `${name}: the site at the foot at 12 px in the faint ink, 6 px after its 14 px icon`);
    said(whole.day.iso === '2026-12-05' && whole.day.figures.includes('tabular-nums') && near(whole.day.x + whole.day.width, whole.words.x + whole.words.width - 12), `${name}: the day at the right end in figures of one width`);
    said(near(whole.picture.width, 558 * 0.32) && near(whole.picture.right, 1) && near(whole.picture.height, whole.box.height - 2) && whole.picture.alt === '' && whole.picture.loading === 'lazy' && whole.picture.fit === 'cover', `${name}: the picture at the right, ${whole.picture.width.toFixed(1)} px wide, as tall as the card`);
    await widen(page, 'whole', 900);
    const wide = await measure(page, part('whole'));
    said(near(wide.picture.width, 220), `${name}: in a wide card the picture is 220 px and no more (${wide.picture.width.toFixed(1)})`);
    await widen(page, 'whole', 560);

    // The least to say, what fails, what is long, and an address no page may follow.
    const bare = await measure(page, part('bare'));
    said(near(bare.box.height, 84) && !bare.summary && !bare.day && !bare.picture && bare.icon.plain && bare.icon.ring !== 'none' && near(bare.words.width, bare.box.width - 2) && near(bare.foot.bottom, 11), `${name}: one with the least to say is 84 px tall, a ring for its icon, its words the whole width and its site at the foot`);
    const tip = await page.evaluate((at) => document.querySelector(`${at} .mg-link-card`).dataset.tip, part('bare'));
    said(tip === 'The page has not been read yet.', `${name}: why it has no more to say is its tip`);
    const lost = await measure(page, part('lost'));
    said(lost.icon.plain && near(lost.site.x, whole.site.x) && !lost.picture && near(lost.words.width, lost.box.width - 2), `${name}: an icon that fails is the ring, the site where it stood, and a picture that fails leaves the words the whole width`);
    const long = await measure(page, part('long'));
    said(long.title.lines === 2 && long.title.cut && near(long.box.width, 560) && long.title.x + long.title.width <= long.words.x + long.words.width && long.site.cut && !long.day.cut && near(long.day.words - long.site.x - long.site.width, 8), `${name}: a long headline is cut at two lines inside the card, a long site cut 8 px before the day (${(long.day.words - long.site.x - long.site.width).toFixed(1)}), the day whole`);
    const unsafe = await measure(page, part('unsafe'));
    said(unsafe.tag === 'SPAN' && unsafe.href === null && near(unsafe.box.width, 560) && unsafe.title.weight === '600', `${name}: an address no page may follow is the same card with no link`);

    // Narrow: at 460 px the picture over the words, at 461 beside them.
    const narrow = await measure(page, part('narrow'));
    said(near(narrow.picture.x, 1) && near(narrow.picture.y, 1) && near(narrow.picture.width, 458) && near(narrow.picture.height, 128) && near(narrow.words.y, 129) && near(narrow.words.width, 458), `${name}: in a card 460 px wide the picture is over the words, the full width and 128 px tall`);
    await widen(page, 'narrow', 461);
    const beside = await measure(page, part('narrow'));
    said(beside.picture.x > beside.words.x && near(beside.picture.y, 1), `${name}: at 461 px it is beside them again`);
    await widen(page, 'narrow', 460);
    await widen(page, 'long', 300);
    const tall = await measure(page, part('long'));
    said(tall.title.lines === 3 && tall.title.cut, `${name}: a narrow card's headline may take three lines`);
    await widen(page, 'long', 560);

    // The feed.
    const two = await feed(page, part('feed'));
    const [a, b, c] = two.items;
    said(two.role === 'list' && two.label === 'Bookmarks' && two.items.length === 3 && two.items.every((one) => one.role === 'listitem'), `${name}: the feed is a list named Bookmarks, each card an item`);
    said(near(a.width, 316) && near(b.x, 324) && near(b.y, a.y) && near(a.height, b.height) && near(c.x, 0) && near(c.width, 316) && near(c.y - a.bottom, 8), `${name}: at 640 px two to a line 8 px apart, each ${a.height.toFixed(1)} px tall, the one left alone half the width 8 px under`);
    await widen(page, 'feed', 639);
    const one = await feed(page, part('feed'));
    said(one.items.every((each) => near(each.x, 0) && near(each.width, 639)), `${name}: at 639 px one to a line`);
    await widen(page, 'feed', 1100);
    const most = await feed(page, part('feed'));
    said(near(most.items[0].y, most.items[1].y) && most.items[2].y > most.items[0].y, `${name}: never three to a line, however wide`);
    await page.evaluate((at) => document.querySelector(at).style.setProperty('--mg-link-feed-gap', '16px'), part('feed'));
    const apart = await feed(page, part('feed'));
    said(near(apart.items[2].y - apart.items[0].bottom, 16) && near(apart.items[1].x - apart.items[0].width, 8), `${name}: the room between its lines is the app's to say`);
    await page.evaluate((at) => document.querySelector(at).style.removeProperty('--mg-link-feed-gap'), part('feed'));
    await widen(page, 'feed', 640);

    // A page drawn by Prose, and a column of one.
    const prose = await page.evaluate((at) => {
      const root = document.querySelector(`${at} .mg-prose`);
      const cards = [...root.querySelectorAll('.mg-link-card')];
      return {
        kinds: [...root.children].map((one) => one.className || one.tagName),
        cards: cards.map((one) => one.getAttribute('href')),
        ink: getComputedStyle(cards[0]).color === getComputedStyle(root).color && getComputedStyle(cards[0]).textDecorationLine === 'none',
        mark: getComputedStyle(cards[0], '::before').content,
        links: [...root.querySelectorAll('p a')].map((one) => one.textContent),
      };
    }, part('page'));
    said(prose.kinds.join(' ') === 'H3 mg-link-feed P P' && prose.cards.length === 3 && prose.cards[2] === 'https://wheels.example/truing', `${name}: links alone on their lines are one feed of a page's, a paragraph of two among them (${prose.kinds.join(' ')})`);
    said(prose.links.join() === 'A page nobody has read yet,price list' && prose.ink && prose.mark === 'none', `${name}: a link the app gives no card, and one among words, stay as written; a card is in the words' ink with no underline or mark`);
    const column = await measure(page, part('column'));
    said(near(column.box.width, 370) && near(column.picture.height, 128), `${name}: in a page's column a card is as wide as the column, its picture over its words`);

    // Pointed at.
    await page.hover(`${part('whole')} .mg-link-card`);
    const lit = await measure(page, part('whole'));
    said(lit.edge.ink === lit.inks.strong && lit.edge.ground === lit.inks.raised && lit.edge.under === 'none' && near(lit.box.height, whole.box.height, 0.05), `${name}: pointed at, the raised ground and the stronger line, nothing moved`);
    await page.mouse.move(2, 2);
    said(away.length === 0, `${name}: nothing was asked of any other machine to draw them${away.length ? `: ${away.join(', ')}` : ''}`);

    if (name === 'dark') {
      const at = await page.locator(part('whole')).boundingBox();
      const last = await page.locator(part('long')).boundingBox();
      await pictures.look(page, 'link-cards', { clip: { x: at.x - 8, y: at.y - 8, width: 576, height: last.y + last.height - at.y + 16 } });
      await page.evaluate((at) => document.querySelector(at).scrollIntoView({ block: 'center' }), part('narrow'));
      const slim = await page.locator(part('narrow')).boundingBox();
      await pictures.look(page, 'link-cards-narrow', { clip: { x: slim.x - 8, y: slim.y - 8, width: 476, height: slim.height + 16 } });
    }

    // By the keys: one stop each, and Enter told to the app.
    await page.focus(`${part('feed')} .mg-link-feed-item:first-child .mg-link-card`);
    await page.keyboard.press('Tab');
    const next = await page.evaluate(() => {
      const on = document.activeElement;
      const style = getComputedStyle(on);
      return { href: on.getAttribute('href'), lit: style.boxShadow !== 'none' || (style.outlineStyle !== 'none' && style.outlineColor !== 'rgba(0, 0, 0, 0)') };
    });
    await page.keyboard.press('Enter');
    said(next.href === 'https://paintshop.example/masking' && next.lit && (await toast(page, 'Masking a frame before the base coat: opened')), `${name}: one stop of Tab to the next card, drawn with the keyboard, and Enter told to the app`);

    // By the pointer: a plain press told to the app, which opens nothing of the browser's; Ctrl and the middle button do.
    await page.click(`${part('whole')} .mg-link-card`);
    said((await toast(page, 'Kestrel Drives, prices for 2027: opened')) && page.context().pages().length === 1, `${name}: a plain press is told to the app, which took it`);
    const third = `${part('feed')} .mg-link-feed-item:nth-child(3) .mg-link-card`;
    for (const [how, press] of [['Ctrl', { modifiers: ['Control'] }], ['the middle button', { button: 'middle' }]]) {
      // What the browser is left with, once everything on the page has heard it: judged there, and no tab opened.
      await page.evaluate(() => {
        window.leftToBrowser = [];
        window.hearLeft = (event) => {
          window.leftToBrowser.push({ left: !event.defaultPrevented, href: event.target.closest('a')?.getAttribute('href') ?? null, ctrl: event.ctrlKey, button: event.button });
          event.preventDefault();
        };
        for (const kind of ['click', 'auxclick']) window.addEventListener(kind, window.hearLeft);
      });
      await page.click(third, press);
      const left = await page.evaluate(() => {
        for (const kind of ['click', 'auxclick']) window.removeEventListener(kind, window.hearLeft);
        return window.leftToBrowser;
      });
      const asked = (await toasts(page)).some((one) => one.includes('Truing'));
      const [only] = left;
      said(left.length === 1 && only.left && only.href === 'https://wheels.example/truing' && (how === 'Ctrl' ? only.ctrl && only.button === 0 : only.button === 1) && !asked, `${name}: a press with ${how} is left to the browser, the app never asked (${JSON.stringify(left)}${asked ? ', and the app was asked' : ''})`);
    }
    said(away.length === 0, `${name}: and no link was followed by any of it${away.length ? `: ${away.join(', ')}` : ''}`);
    said(errors.length === 0, `${name}: no error${errors.length ? `: ${errors.join('; ')}` : ''}`);
  } catch (error) {
    said(false, `${name}: the check ran to its end: ${error.stack ?? error}`);
  } finally {
    await page.context().close();
  }
}
await browser.close();
process.exit(end('linkcards'));
