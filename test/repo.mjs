// The demo's Repository (Alt+Shift+P): a boxed panel headed by crumbs at the panel's title tokens, over an outline of
// files whose size and time stand in columns of words at each line's right (gap 89); and the Objectives drawn as
// ArgoFab's rail draws them (its four asks): every line on one left edge, each mark drawn and not read out, the dot on a
// folded heading saying the app's words, the keyboard's line unfilled with the focus ring alone, a tag in the accent.
// Its shot `outline-repo` is held to a baseline.
//
//   node test/repo.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('repo', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+P');
  const view = '.mg-view:not([hidden]) .demo-repo';
  const files = `${view} .mg-outline[data-label="Files"]`;
  const goals = `${view} .mg-outline[data-label="Objectives"]`;
  await page.waitForSelector(`${files} .mg-outline-line`, { timeout: 10000 });
  const frame = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

  // The columns of words: each at its line's right, right-aligned, one under another, said with their names.
  const columns = await page.evaluate((files) => {
    const lines = [...document.querySelectorAll(`${files} .mg-outline-line`)];
    const words = lines.map((line) => [...line.querySelectorAll('.mg-outline-words')]);
    const rights = (at) => [...new Set(words.map((one) => Math.round(one[at].getBoundingClientRect().right)))];
    return {
      lines: lines.length,
      sizes: words.map((one) => one[0].textContent),
      sizeRights: rights(0),
      whenRights: rights(1),
      lineRight: Math.round(lines[0].getBoundingClientRect().right),
      align: getComputedStyle(words[1][0]).textAlign,
      said: words[1][0].getAttribute('aria-label'),
      button: lines[1].querySelector('.mg-outline-words button') !== null,
    };
  }, files);
  said(columns.lines === 5 && columns.sizes.join(',') === ',4.2 kB,11.8 kB,1.3 kB,612 B' && columns.sizeRights.length === 1 && columns.whenRights.length === 1 && columns.lineRight - columns.whenRights[0] <= 16 && columns.align === 'right' && columns.said === 'Size: 4.2 kB' && !columns.button, `a file's size and time in columns of words at its line's right (${columns.sizes.filter(Boolean).join(', ')}), one under another, at the right, said with their names ("${columns.said}")`);

  // The panel's title at its tokens: 15 px at 650 by default, then a place's crumbs at 13 px and 700.
  const title = () => page.evaluate((view) => {
    const one = getComputedStyle(document.querySelector(`${view} .mg-boxed-title`));
    return `${one.fontSize}/${one.fontWeight}`;
  }, view);
  const usual = await title();
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'boxed-title-size': 13, 'boxed-title-weight': 700 }));
  await frame();
  const crumbs = await title();
  said(usual === '15px/650' && crumbs === '13px/700', `a boxed panel's title by its tokens (${usual}, then ${crumbs})`);

  // Every line on one left edge, the levels still said.
  const edges = await page.evaluate((goals) => {
    const lines = [...document.querySelectorAll(`${goals} .mg-outline-line`)];
    return { pads: [...new Set(lines.map((line) => getComputedStyle(line).paddingLeft))], levels: lines.map((line) => line.getAttribute('aria-level')).join('') };
  }, goals);
  const indented = await page.evaluate((files) => [...new Set([...document.querySelectorAll(`${files} .mg-outline-line`)].map((line) => getComputedStyle(line).paddingLeft))].length, files);
  said(edges.pads.length === 1 && edges.levels === '1221' && indented === 2, `every objective on one left edge (${edges.pads.join(', ')}), its levels still said (${edges.levels}); the files stepped in (${indented} edges)`);

  // A mark drawn and not read out, its note saying it.
  const marks = await page.evaluate((goals) => {
    const line = document.querySelector(`${goals} .mg-outline-line[data-line="brief"]`);
    return { hidden: line.querySelector('.mg-outline-mark').getAttribute('aria-hidden'), note: line.querySelector('.mg-outline-note')?.textContent };
  }, goals);
  said(marks.hidden === 'true' && marks.note === ', done', `a line's mark drawn and not read out (aria-hidden ${marks.hidden}), its note saying it ("${marks.note}")`);

  // The dot on Build, folded with the current one inside it, saying the app's words; then Build opened.
  const dot = await page.locator(`${goals} .mg-outline-line[data-line="build"] .mg-outline-dot`).getAttribute('aria-label').catch(() => null);
  said(dot === 'The objective now is in Build', `the dot on a folded heading holding the current one says the app's words ("${dot}")`);

  await page.locator(`${goals} .mg-outline-line[data-line="build"]`).click();
  await page.waitForSelector(`${goals} .mg-outline-tag`, { timeout: 3000 }).catch(() => {});

  // The tag in the accent.
  const tag = await page.evaluate((goals) => {
    const one = document.querySelector(`${goals} .mg-outline-tag`);
    const accent = Object.assign(document.createElement('span'), { style: 'color: var(--mg-accent)' });
    document.body.append(accent);
    const want = getComputedStyle(accent).color;
    accent.remove();
    return { ink: getComputedStyle(one).color, want };
  }, goals);
  said(tag.ink === tag.want, `a tag in the accent (${tag.ink})`);

  // The keyboard's line unfilled: the focus ring alone, by the keys.
  await page.locator(`${goals} .mg-outline-line[data-line="build"]`).focus();
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction((goals) => document.activeElement?.closest(goals) && document.activeElement.dataset.line === 'stack', goals, { timeout: 3000 }).catch(() => {});
  const ring = await page.evaluate(() => {
    const one = document.activeElement;
    const css = getComputedStyle(one);
    return { line: one.dataset.line, selected: one.getAttribute('aria-selected'), ground: css.backgroundColor, ring: css.boxShadow };
  });
  said(ring.line === 'stack' && ring.selected === 'true' && ring.ground === 'rgba(0, 0, 0, 0)' && ring.ring !== 'none', `the keyboard's line (${ring.line}) unfilled (${ring.ground}), the focus ring alone (${ring.ring.slice(0, 40)})`);

  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(5, 890);
  await pictures.look(page, 'outline-repo', { clip: await page.locator(view).boundingBox(), mask: ['.mg-toasts'] });
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'boxed-title-size': 15, 'boxed-title-weight': 650 }));

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}

process.exit(end('repo'));
