// The demo's Study in grid iron (decisions 0207, 0209 and 0210). An outline with fold motion: a branch's lines shrinking to nothing
// before it shuts and growing from nothing as it opens, the lines under it moving with them, and at once with motion off; a
// folder that opens a lesson standing for it as the current line; a name cut short with three dots said whole in the kit's
// tip, one that fits saying none. A lesson's code with room below: three empty lines numbered under the last, reached by a
// press and by ↓, a line written there the text's with the empty lines over it and the room whole again, the text told back
// without the room, one undo taking it back. The agent over the box: its dot and state, its two pickers by a press, by ↓ and by
// the app's key, a model and an agent chosen and told, Disconnect told. The shot `study`.
//
//   node test/study.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('study', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-study';
const panel = `${view} [data-side="study"]`;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, colorScheme: 'dark' });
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
  await palette('Open view: Study');
  await viewOpened(page);
  await page.waitForSelector(`${panel} .mg-outline-line`);
  const told = () => page.locator(`${view} .demo-study-told`).textContent();
  const waitTold = (words) => page.waitForFunction(({ view, words }) => document.querySelector(`${view} .demo-study-told`)?.textContent === words, { view, words }, { timeout: 3000 }).catch(() => {});

  // The current line: the folder that opens the lesson stands for it.
  const current = await page.evaluate((panel) => document.querySelector(`${panel} [aria-current="true"]`)?.dataset.line ?? null, panel);
  said(current === 'light', `the folder that opens the lesson is the current line (${current})`);

  // A name cut short says itself whole in the tip; one that fits says none.
  await page.hover(`${panel} [data-line="colour"]`);
  await page.waitForFunction(() => document.querySelector('.mg-tip:not([data-presence="leaving"])')?.textContent, null, { timeout: 3000 }).catch(() => {});
  const tip = await page.evaluate(() => document.querySelector('.mg-tip')?.textContent ?? '');
  const cut = await page.evaluate((panel) => {
    const name = document.querySelector(`${panel} [data-line="colour"] .mg-outline-name`);
    return name.scrollWidth > name.clientWidth;
  }, panel);
  said(cut && tip.includes('Colour, mixed and blended over the whole of a screen at once'), `a name cut short is said whole in its tip ("${tip}")`);
  await page.hover(`${panel} [data-line="first"]`);
  const fits = await page.evaluate((panel) => document.querySelector(`${panel} [data-line="first"]`).hasAttribute('data-tip'), panel);
  said(!fits, 'a name that fits has no tip');
  await page.mouse.move(1500, 10);

  // Fold motion: the branch's lines shrink before it shuts, the line below moving up with them.
  const heights = (ids) => page.evaluate(({ panel, ids }) => ids.map((id) => document.querySelector(`${panel} [data-line="${id}"]`)?.getBoundingClientRect().height ?? -1), { panel, ids });
  const memoryTop = () => page.evaluate((panel) => document.querySelector(`${panel} [data-line="memory"]`).getBoundingClientRect().top, panel);
  const fullTop = await memoryTop();
  const [lineHeight] = await heights(['first']);
  await page.evaluate((panel) => {
    window.studyFrames = [];
    const line = document.querySelector(`${panel} [data-line="first"]`);
    const memory = document.querySelector(`${panel} [data-line="memory"]`);
    const watch = () => {
      const now = document.querySelector(`${panel} [data-line="first"]`);
      window.studyFrames.push({ first: now ? now.getBoundingClientRect().height : null, memory: memory.getBoundingClientRect().top });
      if (window.studyFrames.length < 40) requestAnimationFrame(watch);
    };
    void line;
    requestAnimationFrame(watch);
  }, panel);
  await page.click(`${panel} [data-line="shaders"] .mg-outline-twist`);
  await page.waitForFunction(() => window.studyFrames.length >= 40, null, { timeout: 5000 });
  const shutting = await page.evaluate(() => window.studyFrames);
  const between = shutting.filter((one) => one.first !== null && one.first > 0.5 && one.first < lineHeight - 0.5);
  const gone = shutting.at(-1).first === null;
  said(between.length >= 2 && gone, `the branch's lines shrank over ${between.length} frames before it shut (${shutting.map((one) => one.first === null ? '–' : one.first.toFixed(0)).join(' ')})`);
  const memoryRose = shutting.filter((one) => one.memory < fullTop - 0.5 && one.memory > fullTop - 4 * lineHeight + 0.5).length;
  said(memoryRose >= 2, `the line below moved up with them over ${memoryRose} frames`);

  // Opening: the lines grow from nothing.
  await page.evaluate((panel) => {
    window.studyFrames = [];
    const watch = () => {
      const now = document.querySelector(`${panel} [data-line="first"]`);
      window.studyFrames.push(now ? now.getBoundingClientRect().height : null);
      if (window.studyFrames.length < 40) requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  }, panel);
  await page.click(`${panel} [data-line="shaders"] .mg-outline-twist`);
  await page.waitForFunction(() => window.studyFrames.length >= 40, null, { timeout: 5000 });
  const opening = await page.evaluate(() => window.studyFrames);
  const growing = opening.filter((one) => one !== null && one > 0.5 && one < lineHeight - 0.5);
  said(growing.length >= 2 && Math.abs(opening.at(-1) - lineHeight) < 0.5, `the lines grew in over ${growing.length} frames to ${opening.at(-1)} px`);

  // With motion off, at once.
  await page.evaluate(() => window.moonglassDemo.app.setMotion('off'));
  await page.click(`${panel} [data-line="shaders"] .mg-outline-twist`);
  const shutAtOnce = await page.evaluate((panel) => !document.querySelector(`${panel} [data-line="first"]`), panel);
  said(shutAtOnce, 'with motion off, the branch shuts at once');
  await page.click(`${panel} [data-line="shaders"] .mg-outline-twist`);
  const openAtOnce = await heights(['first']);
  said(Math.abs(openAtOnce[0] - lineHeight) < 0.5, `and opens at once, its lines whole (${openAtOnce[0]} px)`);
  await page.evaluate(() => window.moonglassDemo.app.setMotion('system'));

  // The code's room below: three empty lines numbered under the last.
  const area = `${view} .mg-code-area`;
  const nums = await page.evaluate((view) => [...document.querySelectorAll(`${view} .mg-code-num`)].map((one) => one.textContent), view);
  said(nums.join(' ') === '1 2 3 4 5 6', `three empty lines numbered under the last (${nums.join(' ')})`);
  const where = await page.evaluate((view) => document.querySelector(`${view} .mg-code-where`)?.textContent ?? '', view);
  said(where.startsWith('3 lines'), `the bar counts the text's own lines (${where.trim()})`);
  // A press on the fifth line puts the caret there; what is typed is the text's, the empty line over it with it.
  const line5 = await page.evaluate((view) => {
    const lines = [...document.querySelectorAll(`${view} .mg-code-line`)];
    const box = lines[4].getBoundingClientRect();
    return { x: box.left + 80, y: box.top + box.height / 2 };
  }, view);
  await page.mouse.click(line5.x, line5.y);
  const caret = await page.evaluate((area) => document.querySelector(area).selectionStart, area);
  const textLength = 'void main() {\n  gl_FragColor = vec4(1.0);\n}'.length;
  said(caret === textLength + 2, `a press on the room's second line puts the caret there (${caret}, the text ${textLength} long)`);
  await page.keyboard.type('x');
  await waitTold('Told "void main() {\\n  gl_FragColor = vec4(1.0);\\n}\\n\\nx"');
  said((await told()) === 'Told "void main() {\\n  gl_FragColor = vec4(1.0);\\n}\\n\\nx"', `the line written is the text's, the empty line over it with it: ${await told()}`);
  const after = await page.evaluate((area) => ({ value: document.querySelector(area).value, at: document.querySelector(area).selectionStart }), area);
  said(after.value.endsWith('x\n\n\n') && after.at === textLength + 3, `the room is whole again under it, the caret after the x (${JSON.stringify(after.value.slice(-5))}, ${after.at})`);
  await page.keyboard.press('Control+z');
  await waitTold('Told "void main() {\\n  gl_FragColor = vec4(1.0);\\n}"');
  said((await told()) === 'Told "void main() {\\n  gl_FragColor = vec4(1.0);\\n}"', `one undo takes it back: ${await told()}`);
  // ↓ from the last line goes on into the room, and Backspace there is only a step.
  await page.evaluate((area) => {
    const el = document.querySelector(area);
    el.focus();
    el.setSelectionRange(el.value.indexOf('}') + 1, el.value.indexOf('}') + 1);
  }, area);
  await page.keyboard.press('ArrowDown');
  const down = await page.evaluate((area) => document.querySelector(area).selectionStart, area);
  said(down === textLength + 1, `↓ from the last line reaches the room (${down})`);
  await page.keyboard.press('Backspace');
  const stepped = await page.evaluate((area) => ({ value: document.querySelector(area).value, at: document.querySelector(area).selectionStart }), area);
  said(stepped.value.endsWith('}\n\n\n') && stepped.at === textLength, `Backspace in the room steps back and takes nothing away (${stepped.at})`);
  await page.keyboard.press('Escape');

  // The agent over the box.
  const line = `${view} .mg-agent-line`;
  const dot = await page.evaluate((line) => {
    const one = document.querySelector(`${line} .mg-agent-line-dot`);
    return { label: one.getAttribute('aria-label'), colour: getComputedStyle(one).backgroundColor, state: document.querySelector(line).dataset.state };
  }, line);
  said(dot.state === 'listening' && dot.label === 'Helper Agent is listening', `its dot says ${dot.label}`);
  await page.click(`${line} .mg-agent-line-model`);
  await page.waitForSelector(`${view} [data-picker="models"] [role="menuitemradio"]`);
  const models = await page.evaluate((view) => [...document.querySelectorAll(`${view} [data-picker="models"] [role="menuitemradio"]`)].map((one) => `${one.textContent}${one.getAttribute('aria-checked') === 'true' ? '*' : ''}`), view);
  said(models.length === 2 && models[0].includes('(default)') && models[0].endsWith('*'), `its models, the one that runs checked: ${models.join(' | ')}`);
  const lit = await page.evaluate(() => document.activeElement?.closest('[data-picker]') !== null);
  said(!lit, 'opened by a press, no line has the keyboard');
  await page.click(`${view} [data-picker="models"] [role="menuitemradio"]:nth-of-type(2)`);
  await waitTold('Model small');
  said((await told()) === 'Model small' && (await page.locator(`${line} .mg-agent-line-model`).textContent()).startsWith('Small 2'), `a model chosen is told and shown (${await told()})`);
  // The agent's picker by the app's key: its checked line has the keyboard, ↓ goes on, Enter chooses.
  await palette('Study: switch agent');
  await page.waitForFunction((view) => document.activeElement?.closest(`${view} [data-picker="agent"]`), view, { timeout: 3000 }).catch(() => {});
  const keyed = await page.evaluate(() => document.activeElement?.textContent ?? '');
  said(keyed.startsWith('Helper Agent'), `by the app's key the agent's picker opens on the one in use (${keyed})`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await waitTold('Agent tutor');
  said((await told()) === 'Agent tutor', `↓ and Enter choose another (${await told()})`);
  // By ↓ on the button, Disconnect.
  await page.focus(`${line} .mg-agent-line-name`);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction((view) => document.activeElement?.closest(`${view} [data-picker="agent"]`), view, { timeout: 3000 }).catch(() => {});
  await page.keyboard.press('End');
  const last = await page.evaluate(() => document.activeElement?.textContent ?? '');
  said(last.startsWith('Disconnect'), `End reaches Disconnect, its keys beside it (${last})`);
  await page.keyboard.press('Enter');
  await waitTold('Disconnected');
  said((await told()) === 'Disconnected' && (await page.locator(line).getAttribute('data-state')) === 'inactive', 'Disconnect is told, and the line says it is inactive');

  // Working: the words at the left, the dot breathing; still at flat.
  await page.fill(`${view} .demo-study-ask textarea`, 'Why a vec4?');
  await page.keyboard.press('Enter');
  await page.waitForSelector(`${line}.is-working .mg-agent-line-state`, { timeout: 3000 }).catch(() => {});
  const working = await page.evaluate((line) => ({ words: document.querySelector(`${line} .mg-agent-line-state`)?.textContent ?? '', moving: getComputedStyle(document.querySelector(`${line} .mg-agent-line-dot`)).animationName }), line);
  said(working.words === 'working…' && working.moving === 'mg-agent-working', `at work it says "${working.words}", its dot breathing (${working.moving})`);

  await page.mouse.move(1500, 10);
  await page.evaluate(() => document.activeElement?.blur());
  // Held still for the shot: the dot breathes only while motion is on.
  await page.evaluate(() => window.moonglassDemo.app.setMotion('off'));
  const box = await page.locator(view).boundingBox();
  await pictures.look(page, 'study', { clip: { x: Math.floor(box.x), y: Math.floor(box.y), width: Math.min(900, Math.ceil(box.width)), height: Math.ceil(box.height) } });

  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('study'));
