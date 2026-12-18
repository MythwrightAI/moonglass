// The Faces (moonglass-193): a person, an agent and a bot told by the ground of their face, as Mythwright tells them. An
// agent's letters in the agent ink on 22% of it, a bot's in the info ink on its soft ground, a person's as ever, though a
// face is asked to be coloured by its name; what they are said after the name of an agent and a bot. In a stack the same,
// mixed on the panel and not seen through, 30% and 28%. In a message at the size the demo says, 30 px with its letters at 12
// and 700, its words beside it; and in a reply. In grid iron, dark and light. The shot `face-kinds`.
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
      await palette('Look: light');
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
    said(at.stack.map((one) => one.letters).join() === 'AM,LB,CO,+2' && at.stack[1].ground === at.agent.stacked && at.stack[1].ink === at.agent.ink && at.stack[2].ground === at.bot.stacked && at.stack[2].ink === at.bot.ink && at.called === 'Here: Ana Moreno, line-builder (agent), conductor (bot) and 2 more', `${look}: in a stack (${at.stack.map((one) => one.letters).join(' ')}) they are mixed on the panel, an agent 30% (${at.stack[1]?.ground}) and a bot 28% (${at.stack[2]?.ground}), none seen through, and said (${at.called})`);
    said(told(at.messages) && named(at.messages) && at.messages.every((one) => one.width === 30 && one.height === 30 && one.size === '12px' && one.weight === '700') && Math.abs(at.beside - 10) < 0.6, `${look}: in a message they are told so too, ${at.messages[0].width} by ${at.messages[0].height} px as the demo says, the letters ${at.messages[0].size} at ${at.messages[0].weight}, the words ${at.beside} px beside`);
    said(told(at.replies) && named(at.replies), `${look}: and in a reply`);
    if (look === 'dark') {
      const b = await page.locator(view).boundingBox();
      const last = await page.locator(`${view} [data-part="messages"]`).boundingBox();
      await pictures.look(page, 'face-kinds', { clip: { x: b.x + 12, y: b.y + 8, width: 536, height: last.y + last.height - b.y - 4 } });
    }
    said(errors.length === 0, `${look}: no page errors (${errors.join('; ') || 'none'})`);
  } catch (error) {
    said(false, `${look}: the check ran to its end: ${error.stack ?? error}`);
  } finally {
    await page.close();
  }
}
await browser.close();
process.exit(end('faces'));
