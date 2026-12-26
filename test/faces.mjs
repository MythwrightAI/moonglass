// The Faces (moonglass-193): a person, an agent and a bot told by the ground of their face, as Mythwright tells them. An
// agent's letters in the agent ink on 22% of it, a bot's in the info ink on its soft ground, a person's as ever, though a
// face is asked to be coloured by its name; what they are said after the name of an agent and a bot. In a stack the same,
// mixed on the panel and not seen through, 30% and 28%. In a message at the size the demo says, 30 px with its letters at 12
// and 700, its words beside it; and in a reply. Each as a box in a list of members (moonglass-194): 9 by 10 px in on the
// panel's ground with a line round it, 6 apart, the face 30 px and 9 from the words, the name at 650 in the ink of its kind,
// what it is at the right, a line for each thing said 3 px apart, a dot for how it stands said in words; pressed anywhere,
// and by Enter, with the act in it its own. In grid iron, dark and light. The shots `face-kinds` and `member-boxes`.
//
//   node test/faces.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('faces', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-faces';

for (const look of ['dark', 'light']) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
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
    if (look === 'light') {
      await palette('Theme: light');
      await page.waitForFunction(() => document.documentElement.hasAttribute('data-light'));
    }
    await palette('Open view: Faces');
    await viewOpened(page, { letGo: true });
    await page.waitForFunction((view) => document.querySelectorAll(`${view} [data-part="messages"] .mg-avatar`).length === 3, view, { timeout: 5000 });
    await page.mouse.move(2, 2);

    const at = await page.evaluate((view) => {
      const root = document.querySelector(view);
      // What CSS a ground or an ink is written as comes to on the page, said as the page says it.
      const shown = (name, value) => {
        const probe = document.createElement('span');
        probe.style[name] = value;
        root.append(probe);
        const said = getComputedStyle(probe)[name];
        probe.remove();
        return said;
      };
      const faces = (part) =>
        [...root.querySelectorAll(`[data-part="${part}"] .mg-avatar`)].map((one) => {
          const style = getComputedStyle(one);
          const box = one.getBoundingClientRect();
          return { name: one.getAttribute('aria-label'), tip: one.dataset.tip, letters: one.textContent, ground: style.backgroundColor, ink: style.color, width: box.width, height: box.height, size: style.fontSize, weight: style.fontWeight };
        });
      const ground = (value) => shown('backgroundColor', value);
      const message = root.querySelector('[data-part="messages"] .mg-message');
      return {
        alone: faces('alone'),
        stack: faces('stack'),
        called: root.querySelector('[data-part="stack"] .mg-avatars').getAttribute('aria-label'),
        messages: faces('messages'),
        replies: faces('replies'),
        beside: message.querySelector('.mg-message-main').getBoundingClientRect().left - message.querySelector('.mg-avatar').getBoundingClientRect().right,
        quiet: { ground: ground('var(--mg-raised-solid)'), ink: shown('color', 'var(--mg-dim)') },
        agent: { ground: ground('color-mix(in srgb, var(--mg-agent) 22%, transparent)'), stacked: ground('color-mix(in srgb, var(--mg-agent) 30%, var(--mg-panel-solid))'), ink: shown('color', 'var(--mg-agent)') },
        bot: { ground: ground('var(--mg-info-soft, color-mix(in srgb, var(--mg-info) 12%, transparent))'), stacked: ground('color-mix(in srgb, var(--mg-info) 28%, var(--mg-panel-solid))'), ink: shown('color', 'var(--mg-info)') },
      };
    }, view);

    const told = (faces) => {
      const [person, agent, bot] = faces;
      return person.ground === at.quiet.ground && person.ink === at.quiet.ink && agent.ground === at.agent.ground && agent.ink === at.agent.ink && bot.ground === at.bot.ground && bot.ink === at.bot.ink;
    };
    const named = (faces) => faces.slice(0, 3).map((one) => one.name).join() === 'Ana Moreno,line-builder (agent),conductor (bot)';
    said(told(at.alone) && new Set(at.alone.slice(0, 3).map((one) => one.ground)).size === 3, `${look}: a person's face on the quiet ground, an agent's on 22% of its ink (${at.agent.ground}), a bot's on the soft ground of the info ink (${at.bot.ground}), the letters in each ink`);
    said(named(at.alone) && at.alone.every((one) => one.tip === one.name), `${look}: an agent and a bot are said to be one after their name, and in its tip (${at.alone.slice(0, 3).map((one) => one.name).join(', ')})`);
    const [person, agent, bot] = at.alone.slice(3);
    said(agent.ground === at.agent.ground && bot.ground === at.bot.ground && person.ground !== at.quiet.ground, `${look}: coloured by the name, a person takes one of the eight and an agent and a bot keep their own`);
    said(at.stack[0].ground === at.quiet.ground && at.stack[0].ink === at.quiet.ink, `${look}: a person in a stack is grey where the app asks (${at.stack[0].ground})`);
    said(at.stack.map((one) => one.letters).join() === 'AM,LB,CO,+2' && at.stack[1].ground === at.agent.stacked && at.stack[1].ink === at.agent.ink && at.stack[2].ground === at.bot.stacked && at.stack[2].ink === at.bot.ink && at.called === 'Here: Ana Moreno, line-builder (agent), conductor (bot) and 2 more', `${look}: in a stack (${at.stack.map((one) => one.letters).join(' ')}) they are mixed on the panel, an agent 30% (${at.stack[1]?.ground}) and a bot 28% (${at.stack[2]?.ground}), none seen through, and said (${at.called})`);
    said(told(at.messages) && named(at.messages) && at.messages.every((one) => one.width === 30 && one.height === 30 && one.size === '12px' && one.weight === '700') && Math.abs(at.beside - 10) < 0.6, `${look}: in a message they are told so too, ${at.messages[0].width} by ${at.messages[0].height} px as the demo says, the letters ${at.messages[0].size} at ${at.messages[0].weight}, the words ${at.beside} px beside`);
    said(told(at.replies) && named(at.replies), `${look}: and in a reply`);
    if (look === 'dark') {
      const b = await page.locator(view).boundingBox();
      const last = await page.locator(`${view} [data-part="messages"]`).boundingBox();
      await pictures.look(page, 'face-kinds', { clip: { x: b.x + 12, y: b.y + 8, width: 536, height: last.y + last.height - b.y - 4 } });
    }
    const members = `${view} [data-part="members"]`;
    await page.evaluate((members) => document.querySelector(members).scrollIntoView({ block: 'center' }), members);
    const boxes = await page.evaluate((members) => {
      const root = document.querySelector(members);
      const shown = (name, value) => {
        const probe = document.createElement('span');
        probe.style[name] = value;
        root.append(probe);
        const said = getComputedStyle(probe)[name];
        probe.remove();
        return said;
      };
      const lines = [...root.querySelectorAll('.mg-boxed-line')].map((one) => {
        const b = one.getBoundingClientRect();
        const s = getComputedStyle(one);
        const face = one.querySelector('.mg-avatar').getBoundingClientRect();
        const words = one.querySelector('.mg-boxed-words').getBoundingClientRect();
        const name = getComputedStyle(one.querySelector('.mg-boxed-line-title'));
        const what = one.querySelector('.mg-boxed-what');
        const rows = [one.querySelector('.mg-boxed-line-head'), ...one.querySelectorAll('.mg-boxed-said')].map((row) => row.getBoundingClientRect());
        const dot = one.querySelector('.mg-boxed-stands');
        return {
          top: b.top,
          bottom: b.bottom,
          left: face.left - b.left,
          over: face.top - b.top,
          face: `${face.width}x${face.height}`,
          apart: words.left - face.right,
          edge: `${s.borderTopWidth} ${s.borderTopColor}`,
          ground: s.backgroundColor,
          name: { ink: name.color, weight: name.fontWeight },
          what: { words: what.textContent, ink: getComputedStyle(what).color, right: words.right - what.getBoundingClientRect().right },
          rows: rows.slice(1).map((row, at) => row.top - rows[at].bottom),
          dot: dot && { says: dot.getAttribute('aria-label'), ground: getComputedStyle(dot).backgroundColor },
        };
      });
      return { lines, line: `1px ${shown('color', 'var(--mg-line)')}`, panel: shown('backgroundColor', 'var(--mg-panel-solid)'), raised: shown('backgroundColor', 'var(--mg-raised-solid)'), text: shown('color', 'var(--mg-text)'), agent: shown('color', 'var(--mg-agent)'), info: shown('color', 'var(--mg-info)'), faint: shown('color', 'var(--mg-faint)'), good: shown('backgroundColor', 'var(--mg-good)') };
    }, members);
    const near = (a, b) => Math.abs(a - b) <= 0.5;
    const each = boxes.lines;
    said(each.every((one) => one.edge === boxes.line && one.ground === boxes.panel && near(one.left, 11) && near(one.over, 10)) && near(each[1].top - each[0].bottom, 6) && near(each[2].top - each[1].bottom, 6), `${look}: each member a box on the panel's ground (${each[0].ground}) with a line round it, 9 by 10 px in, 6 apart`);
    said(each.every((one) => one.face === '30x30' && near(one.apart, 9)), `${look}: the face ${each[0].face} px, ${each[0].apart} from the words`);
    said(each.every((one) => one.name.weight === '650' && one.what.ink === boxes.faint) && each.map((one) => one.name.ink).join('|') === [boxes.text, boxes.agent, boxes.info].join('|') && each.map((one) => one.what.words).join() === 'person,agent,bot' && each.every((one) => near(one.what.right, 0)), `${look}: the name at 650 in the ink of its kind, what it is at the right in the faint ink`);
    said(each[1].rows.length === 2 && each[1].rows.every((gap) => near(gap, 3)) && each[1].dot?.says === 'Working' && each[1].dot.ground === boxes.good && !each[0].dot, `${look}: a line for each thing said, ${each[1].rows.map((gap) => gap.toFixed(1)).join(' and ')} px apart, and a dot for how an agent stands, said in words`);
    const agentBox = `${members} .mg-boxed-line:nth-child(2)`;
    const toast = (words) => page.waitForFunction((words) => [...document.querySelectorAll('.mg-toast')].some((one) => one.textContent.includes(words)), words, { timeout: 5000 }).then(() => true, () => false);
    const times = (words) => page.evaluate((words) => [...document.querySelectorAll('.mg-toast')].filter((one) => one.textContent.includes(words)).length, words);
    if (look === 'dark') {
      const b = await page.locator(members).boundingBox();
      await pictures.look(page, 'member-boxes', { clip: { x: b.x - 8, y: b.y - 8, width: b.width + 16, height: b.height + 16 } });
    }
    // The act in the box first, which must not open it; then the box itself, pressed by its corner, away from its name.
    await page.click(`${agentBox} .mg-boxed-action button`);
    said((await toast('line-builder: made manager')) && (await times('line-builder: opened')) === 0, `${look}: Make manager in the box is its own button, and does not open it`);
    await page.hover(agentBox, { position: { x: 120, y: 8 } });
    const [pointed, underlined] = await page.evaluate((agentBox) => [getComputedStyle(document.querySelector(agentBox)).backgroundColor, getComputedStyle(document.querySelector(`${agentBox} .mg-boxed-open`)).textDecorationLine], agentBox);
    // What a press would land on at each corner, on the face and on the dot: the one button that opens it.
    const size = await page.locator(agentBox).boundingBox();
    const under = await page.evaluate(
      ([agentBox, spots]) => {
        const middle = (selector) => {
          const b = document.querySelector(`${agentBox} ${selector}`).getBoundingClientRect();
          return [b.left + b.width / 2, b.top + b.height / 2];
        };
        return [...spots, middle('.mg-avatar'), middle('.mg-boxed-stands')].map(([x, y]) => Boolean(document.elementFromPoint(x, y)?.closest('.mg-boxed-open')));
      },
      [agentBox, [[size.x + 4, size.y + 4], [size.x + size.width - 4, size.y + 4], [size.x + 4, size.y + size.height - 4], [size.x + size.width - 4, size.y + size.height - 4]]],
    );
    await page.mouse.click(size.x + 4, size.y + size.height - 4);
    said(pointed === boxes.panel && underlined === 'underline' && under.every(Boolean) && (await toast('line-builder: opened')), `${look}: pointed at, its name is underlined and the box on the same ground (${pointed}), and a press at any corner, on the face or on the dot opens it (${under.join(', ')})`);
    await page.focus(`${agentBox} .mg-boxed-action button`);
    await page.keyboard.press('Tab');
    const keyed = await page.evaluate((members) => ({ name: document.activeElement?.textContent, round: getComputedStyle(document.querySelector(`${members} .mg-boxed-line:nth-child(3)`)).boxShadow }), members);
    await page.keyboard.press('Enter');
    said(keyed.name === 'conductor' && keyed.round !== 'none' && (await toast('conductor: opened')), `${look}: Tab goes on to the next box that opens, the keyboard drawn round it, and Enter opens it`);
    said(errors.length === 0, `${look}: no page errors (${errors.join('; ') || 'none'})`);
  } catch (error) {
    said(false, `${look}: the check ran to its end: ${error.stack ?? error}`);
  } finally {
    await page.close();
  }
}
await browser.close();
process.exit(end('faces'));
