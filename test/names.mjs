// A name that opens its thing (decision 0198, moonglass-249), drawn in grid iron, dark and light: a card's tag, a person and a page
// mentioned, a crumb, a page's line, a line of a page's contents, a member's box, a file in a list, a passage with comments, a row
// linked from a table and a title in a list, each pointed at: underlined, with nothing behind it changed, and as before once left;
// with the keyboard a line round it and nothing behind it. A person who opens nothing shows nothing, and a button with a word of its
// own has its ground. The shots `names-pointed`, the member's box pointed at, and `names-pointed-light`.
//
//   node test/names.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('names', said);
const browser = await launch();
const box = '#check-names';
/** Each kind: what is pointed at, what its ground is drawn on, and the words underlined. */
const KINDS = {
  'a tag': ['button.mg-card-tag-words', 'button.mg-card-tag-words', '.mg-card-tag-title'],
  'a person': ['[data-of="opens"] .mg-mentioned', '[data-of="opens"] .mg-mentioned', '[data-of="opens"] .mg-mentioned'],
  'a page mentioned': ['.mg-mention-chip', '.mg-mention-chip', '.mg-mention-title'],
  'a crumb': ['a.mg-crumb', 'a.mg-crumb', 'a.mg-crumb'],
  'a page': ['a.mg-page-line', 'a.mg-page-line', '.mg-prose-page-title'],
  'a heading': ['.mg-contents-list a', '.mg-contents-list a', '.mg-contents-list a'],
  'a member': ['.mg-boxed-line', '.mg-boxed-line', '.mg-boxed-open'],
  'a file': ['.mg-files-entry', '.mg-files-entry', '.mg-files-name'],
  'a passage': ['.mg-commented-line', '.mg-commented-line', '.mg-commented-line > q'],
  'a linked row': ['button.mg-linked-row', 'button.mg-linked-row', 'button.mg-linked-row'],
  'a title': ['.mg-button-line.named', '.mg-button-line.named', '.mg-button-line.named'],
};

try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => {
    document.activeElement?.blur();
    document.documentElement.dataset.theme = 'grid-iron';
    const { preact, jsx, kit } = window.moonglassParts;
    const { jsx: h, jsxs } = jsx;
    const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-names' }));
    box.style.cssText = 'position:fixed;left:100px;top:40px;width:480px;height:780px;z-index:60;box-sizing:border-box;padding:20px;display:grid;gap:14px;align-content:start;justify-items:start;background:var(--mg-panel-solid)';
    const nothing = () => {};
    const link = (event) => event.preventDefault();
    const source = { fields: [{ id: 'carts', name: 'Carts', width: 300, kind: 'link', linkTitle: () => 'The red cart', openLink: nothing }], count: () => 1, read: () => [{ carts: 'c1' }], stands: () => 'here' };
    preact.render(jsxs(preact.Fragment, { children: [
      h(kit.CardTag, { face: { before: '127', title: 'A guard on the press', after: 'Ready' }, onOpen: nothing }),
      jsxs('p', { style: 'margin:0', children: [h('span', { 'data-of': 'opens', children: h(kit.MentionChip, { kind: 'person', label: '@ana', onOpen: nothing }) }), ' and ', h('span', { 'data-of': 'none', children: h(kit.MentionChip, { kind: 'person', label: '@ben' }) }), ' read ', h(kit.MentionChip, { kind: 'page', label: 'Paint booths', onOpen: nothing })] }),
      h('a', { class: 'mg-crumb', href: '#line', onClick: link, children: 'The line' }),
      h('div', { class: 'mg-prose', style: 'width:100%', children: h(kit.PageLine, { href: '#shifts', title: 'Shifts', onLink: () => true }) }),
      h(kit.Contents, { source: '# Page\n\n## The body line', id: 'names' }),
      h('div', { style: 'width:100%', children: h(kit.PanelLine, { look: 'member-box', title: 'line-builder', said: 'builds the line', what: 'agent', kind: 'agent', onOpen: nothing }) }),
      h('div', { style: 'width:100%', children: h('button', { type: 'button', class: 'mg-files-entry', children: h('span', { class: 'mg-files-name', children: 'plan.md' }) }) }),
      h('div', { style: 'width:100%', children: jsxs('button', { type: 'button', class: 'mg-commented-line', children: [h('q', { children: 'six turns, then one back' }), h('span', { class: 'mg-commented-count', children: '1 comment' })] }) }),
      h('div', { style: 'position:relative;width:100%;height:70px', children: h(kit.TableView, { source, label: 'Linked', look: 'grid', rowKey: () => 'one' }) }),
      h('ul', { class: 'mg-button-lines', style: 'width:100%', children: h('li', { children: h('button', { type: 'button', class: 'mg-control mg-button mg-button-line named', children: 'Spare bulbs in the order' }) }) }),
      h('button', { type: 'button', class: 'mg-button quiet', id: 'names-save', children: 'Save' }),
    ] }), box);
  });
  await page.waitForSelector(`${box} button.mg-linked-row`);
  // What is behind a name and whether it is underlined, once what eases has come there.
  const seen = (kind) => page.evaluate(async ([box, [, ground, name]]) => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const at = (one) => document.querySelector(`${box} ${one}`);
    await Promise.all(at(ground).getAnimations({ subtree: true }).map((one) => one.finished.catch(() => null)));
    const s = getComputedStyle(at(ground));
    const words = getComputedStyle(at(name));
    const full = getComputedStyle(document.documentElement).getPropertyValue('--mg-text').trim();
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.color = full;
    const ink = getComputedStyle(probe).color;
    probe.remove();
    // A chip's rule under its title is its underline.
    const chip = name === '.mg-mention-title';
    return { ground: `${s.backgroundColor} ${s.backgroundImage}`, line: chip ? words.borderBottomColor === ink : words.textDecorationLine === 'underline' && (words.textDecorationColor === words.color), outline: s.outlineStyle !== 'none' || s.boxShadow !== 'none' };
  }, [box, KINDS[kind]]);
  for (const light of [false, true]) {
    await page.evaluate((light) => document.documentElement.toggleAttribute('data-light', light), light);
    const wrong = [];
    for (const kind of Object.keys(KINDS)) {
      await page.mouse.move(2, 2);
      const rest = await seen(kind);
      await page.hover(`${box} ${KINDS[kind][0]}`);
      const pointed = await seen(kind);
      if (kind === 'a member') await pictures.look(page, `names-pointed${light ? '-light' : ''}`, { clip: await page.locator(box).boundingBox() });
      await page.mouse.move(2, 2);
      const left = await seen(kind);
      if (rest.ground !== pointed.ground || rest.line || !pointed.line || left.line || left.ground !== rest.ground) wrong.push(`${kind}: ${JSON.stringify({ rest, pointed, left })}`);
    }
    said(!wrong.length, `${light ? 'light' : 'dark'}: each kind of name is underlined as it is pointed at, nothing behind it changed, and as before once left (${wrong.join('; ') || Object.keys(KINDS).join(', ')})`);
  }
  await page.evaluate(() => document.documentElement.removeAttribute('data-light'));
  // With the keyboard: what Tab reaches.
  await page.evaluate(() => document.activeElement?.blur());
  await page.focus(`${box} button.mg-card-tag-words`);
  await page.keyboard.press('Shift+Tab');
  const keyed = {};
  for (let n = 0; n < 24; n += 1) {
    await page.keyboard.press('Tab');
    const on = await page.evaluate(([box, kinds]) => Object.entries(kinds).find(([, [press, , name]]) => document.activeElement === document.querySelector(`${box} ${press}`) || document.activeElement === document.querySelector(`${box} ${name}`))?.[0] ?? null, [box, KINDS]);
    if (on && !keyed[on]) keyed[on] = await seen(on);
  }
  const rests = {};
  await page.evaluate(() => document.activeElement?.blur());
  for (const kind of Object.keys(keyed)) rests[kind] = await seen(kind);
  const off = Object.keys(keyed).filter((kind) => keyed[kind].ground !== rests[kind].ground || !keyed[kind].outline);
  said(Object.keys(keyed).length >= 9 && !off.length, `with the keyboard each has a line round it and nothing behind it (${Object.keys(keyed).join(', ')}${off.length ? `; not ${off.join(', ')}` : ''})`);
  const none = `${box} [data-of="none"] .mg-mentioned`;
  const quiet = () => page.evaluate((none) => { const s = getComputedStyle(document.querySelector(none)); return `${s.backgroundColor} ${s.textDecorationColor}`; }, none);
  const before = await quiet();
  await page.hover(none);
  const after = await quiet();
  await page.hover('#names-save');
  const button = await page.evaluate(() => getComputedStyle(document.querySelector('#names-save')).backgroundColor);
  said(before === after && button !== 'rgba(0, 0, 0, 0)', `a person who opens nothing shows nothing, and a button with a word of its own has its ground (${button})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('names'));
