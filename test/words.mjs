// Tokens of words (decision 0057), on the demo's Layout (Alt+T) and the bubbles page: a line of text, a list of lines
// and a choice, applied while the page runs as the numbers are, with no reload.
//
// - applied by the app (`app.tokens.apply`): the first slide's line, the examples under it (the first the field's
//   hint) and what stands behind the stage, each read from the page, and the table of values saying them;
// - refused in a sentence each (a line with a break, an empty list, a choice written another way, pointed to the one
//   meant), and the last good value of each kept;
// - from the demo's box by the keys (Ctrl+Enter), whole: a word token it does not name goes back to its default;
// - on the bubbles page, the backdrop chosen by its token (flowers, then none) and the front screen's line changed;
// - every command has keys; the shot `tokens-words` held to its baseline.
//
//   node test/words.mjs [address] [--shots] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('words', said);
const browser = await launch({ webgpu: true });

/** The words the Layout shows: the first slide's line, the examples, the field's hint, what is behind, the table. */
const words = (page) =>
  page.evaluate(() => ({
    line: document.querySelector('.demo-layout [data-slide="start"] h2')?.textContent ?? null,
    examples: [...document.querySelectorAll('.demo-layout [data-slide="start"] .demo-layout-examples li')].map((one) => one.textContent),
    hint: document.querySelector('.demo-layout .mg-stage-foot textarea, .demo-layout .mg-stage-foot [contenteditable], .demo-layout .mg-stage-foot input')?.getAttribute('placeholder') ?? null,
    behind: document.querySelector('.demo-layout-stage')?.dataset.backdrop ?? null,
    table: Object.fromEntries([...document.querySelectorAll('.demo-layout-now tr')].map((one) => [one.dataset.token, one.querySelector('td')?.textContent])),
    loaded: window.loadedOnce,
  }));

try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => (window.loadedOnce = Math.random()));
  const once = await page.evaluate(() => window.loadedOnce);

  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+t');
  await page.waitForSelector('.demo-layout [data-slide="start"] .demo-layout-examples');
  const start = await words(page);
  said(start.line === 'What shall we make?' && start.examples.join('|') === 'A paint shop planner' && start.hint === 'A paint shop planner' && start.behind === 'none', `the Layout shows the words' defaults: "${start.line}", ${start.examples.length} example, the hint "${start.hint}", behind ${start.behind}`);

  // Applied by the app: each follows at once, and the page is never loaded again.
  const applied = await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'front-line': 'Which car next?', 'front-examples': ['A coupe', 'A van', 'A pickup'], backdrop: 'flowers' }));
  await page.waitForFunction(() => document.querySelector('.demo-layout-stage')?.dataset.backdrop === 'flowers');
  const now = await words(page);
  said(applied.refused.length === 0 && applied.changed.join(',') === 'front-line,front-examples,backdrop', `the app applies a line, a list and a choice, none refused (${applied.changed.join(', ')})`);
  said(now.line === 'Which car next?' && now.examples.join('|') === 'A coupe|A van|A pickup' && now.hint === 'A coupe', `the line, the examples and the field's hint follow ("${now.line}"; ${now.examples.join(', ')}; "${now.hint}")`);
  said(now.behind === 'flowers' && now.table.backdrop === '"flowers"' && now.table['front-examples'] === '"A coupe", "A van", "A pickup"', `what is behind follows the choice, and the table says each (${now.table.backdrop}; ${now.table['front-examples']})`);
  said(now.loaded === once, 'and the page was never loaded again');

  // Refused: a sentence each, and the last good value of each kept.
  const refused = await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'front-line': 'Two\nlines', 'front-examples': [], backdrop: 'Petals' }));
  const kept = await words(page);
  said(
    refused.refused.length === 3 && /"front-line" is a line of text .*; a line has no line breaks\./.test(refused.refused[0]) && /"front-examples" is a list of 1 to 6 lines .*; this has 0\./.test(refused.refused[1]) && /"backdrop" is one of "bubbles", "flowers" or "none" .*, not "Petals"\./.test(refused.refused[2]),
    `each value refused is said (${refused.refused.join(' ')})`,
  );
  said(kept.line === 'Which car next?' && kept.examples.length === 3 && kept.behind === 'flowers', 'and the last good value of each is kept');

  // From the box, whole: a choice written another way is pointed to, and what the look does not name goes back.
  await page.locator('.demo-layout-text').fill(JSON.stringify({ backdrop: 'Bubbles', 'front-examples': ['A tractor'] }));
  await page.locator('.demo-layout-text').focus();
  await page.keyboard.press('Control+Enter');
  await page.waitForFunction(() => document.querySelector('.demo-layout [data-slide="start"] h2')?.textContent === 'What shall we make?');
  const problem = await page.locator('.demo-layout-file .mg-field-problem, .demo-layout-file [role="alert"]').first().textContent({ timeout: 3000 }).catch(() => '');
  const whole = await words(page);
  said(/"backdrop" is one of .*, not "Bubbles"; did you mean "bubbles"\?/.test(problem ?? ''), `a choice written another way is said under the box, the one meant pointed to (${problem})`);
  said(whole.line === 'What shall we make?' && whole.examples.join('|') === 'A tractor' && whole.behind === 'flowers', `a look applied whole by Ctrl+Enter: its list taken, the line not named back to its default, the refused choice kept ("${whole.line}"; ${whole.examples.join(', ')}; ${whole.behind})`);

  // The shot: the words applied, the petals behind the stage.
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'front-line': 'Which car next?', 'front-examples': ['A coupe', 'A van', 'A pickup'] }));
  await page.mouse.move(700, 1060);
  await page.waitForFunction(() => document.querySelector('.demo-layout [data-slide="start"] h2')?.textContent === 'Which car next?' && document.querySelector('.demo-layout .mg-stage').getAnimations({ subtree: true }).length === 0, null, { timeout: 5000 });
  await pictures.look(page, 'tokens-words', { clip: await page.locator('.demo-layout-stage').boundingBox() });

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
  await page.close();

  // The bubbles page: the backdrop chosen by its token, and the front screen's line.
  const bubbles = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const bubbleErrors = [];
  bubbles.on('pageerror', (error) => bubbleErrors.push(error.message));
  await bubbles.goto(`${address}/bubbles/?seed=5&restafter=60000&gpu=webgl2`);
  await bubbles.waitForFunction(() => window.moonglassBubbles?.stats()?.drawn > 10, null, { timeout: 30000 });
  await bubbles.evaluate(() => window.moonglassBubbles.tokens.apply({ backdrop: 'flowers', 'front-line': 'Something new', 'front-examples': ['A greenhouse log'] }));
  const flowered = await bubbles.waitForFunction(() => window.moonglassBubbles.stats()?.scene === 'flowers' && window.moonglassBubbles.stats().drawn > 0, null, { timeout: 15000 }).then(() => true, () => false);
  const front = await bubbles.evaluate(() => ({ line: document.querySelector('main.front h1')?.textContent, hint: document.querySelector('main.front textarea, main.front input')?.getAttribute('placeholder') }));
  said(flowered && front.line === 'Something new' && front.hint === 'A greenhouse log', `the bubbles page draws the flowers its token chose, and its front screen says the line and the hint ("${front.line}", "${front.hint}")`);
  await bubbles.evaluate(() => window.moonglassBubbles.tokens.apply({ backdrop: 'none' }));
  const none = await bubbles.waitForFunction(() => !document.querySelector('canvas.mg-backdrop-layer'), null, { timeout: 5000 }).then(() => true, () => false);
  said(none, 'and none takes the backdrop away');
  said(bubbleErrors.length === 0, `no errors on the bubbles page (${bubbleErrors.join('; ') || 'none'})`);
  await bubbles.close();
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('words'));
