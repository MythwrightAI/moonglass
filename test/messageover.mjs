// A line of the app's over a message's words (moonglass-191), in grid iron, dark and light: "Pinned by" between who said it and what,
// a pin 11 px, 4 px before faint words; read after the name and before the words; none and no room on a message not pinned, as tall as
// in a list that says nothing of it; one carried on too; pinned and unpinned while the list is read, above what is read, nothing read
// moves, and at its foot it stays at its foot. The shots `message-over` and `message-over-light`.
//
//   node test/messageover.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('messageover', said);
const browser = await launch();
const box = '#check-over';
const near = (a, b, by = 0.6) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => {
    document.activeElement?.blur();
    document.documentElement.dataset.theme = 'grid-iron';
    const { preact, hooks, jsx, kit } = window.moonglassParts;
    const { jsx: h, jsxs } = jsx;
    const at = Date.UTC(2026, 11, 14, 9);
    const messages = Array.from({ length: 40 }, (_, n) => ({ id: `m${n}`, author: n % 5 === 4 ? 'ana' : n % 2 ? 'ben' : 'ana', name: n % 5 === 4 || n % 2 === 0 ? 'Ana Lima' : 'Ben Okafor', at: at + n * 4e5, text: `Message ${n}` }));
    const box = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'check-over' }));
    box.style.cssText = 'position:fixed;left:40px;top:40px;width:480px;height:420px;z-index:60;background:var(--mg-panel-solid)';
    const pin = () => jsxs(preact.Fragment, { children: [h(kit.Glyph, { name: 'pin' }), h('span', { children: 'Pinned by Ben Okafor' })] });
    const List = () => {
      const [pinned, setPinned] = hooks.useState([]);
      const [said, setSaid] = hooks.useState(false);
      window.pinned = setPinned;
      window.sayOver = setSaid;
      return h(kit.MessageList, { label: 'Over', now: at + 1e8, source: { messages: () => messages, stands: () => 'here' }, look: 'channel', over: said ? (message) => (pinned.includes(message.id) ? pin() : null) : undefined });
    };
    preact.render(h(List, {}), box);
  });
  await page.waitForSelector(`${box} .mg-message`);
  const settled = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))));
  const list = `${box} .mg-messages-list`;
  // A place some way up, where what is in sight is not the end.
  const scroll = async (to) => { await page.evaluate(([list, to]) => (document.querySelector(list).scrollTop = to), [list, to]); await settled(); await settled(); };
  const rows = () => page.evaluate((list) => { const top = document.querySelector(list).getBoundingClientRect().top; return Object.fromEntries([...document.querySelectorAll(`${list} .mg-message`)].map((one) => [one.dataset.key, { top: one.getBoundingClientRect().top - top, height: one.getBoundingClientRect().height }])); }, list);
  const pins = async (ids) => { await page.evaluate((ids) => window.pinned(ids), ids); await settled(); await settled(); };
  await scroll(700);
  const without = await rows();
  await page.evaluate(() => window.sayOver(true));
  await settled();
  const same = await rows();
  said(Object.keys(without).length > 4 && Object.keys(without).every((id) => near(without[id].height, same[id]?.height ?? -1, 0.01)) && (await page.locator(`${box} .mg-message-over`).count()) === 0, 'a message that is not pinned has no line and no room for one');

  const inSight = Object.entries(same).filter(([, one]) => one.top >= 0).map(([id]) => id);
  const above = Object.keys(same).filter((id) => same[id].top + same[id].height < 0).at(-1);
  await pins([above]);
  const pinnedAbove = await rows();
  const grew = pinnedAbove[above].height - same[above].height;
  const still = inSight.every((id) => !pinnedAbove[id] || near(pinnedAbove[id].top, same[id].top, 1));
  await pins([]);
  const back = await rows();
  said(grew > 10 && still && inSight.every((id) => !back[id] || near(back[id].top, same[id].top, 1)), `one pinned above what is read is ${grew.toFixed(0)} px taller, and nothing read moves, nor as it is let go`);

  const [first, second] = [inSight[0], inSight[1]];
  await pins([first, second]);
  const at = await page.evaluate(([list, id]) => {
    const one = document.querySelector(`${list} [data-key="${id}"]`);
    const over = one.querySelector('.mg-message-over');
    const b = (el) => el.getBoundingClientRect();
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.color = 'var(--mg-faint)';
    const faint = getComputedStyle(probe).color;
    probe.remove();
    const words = one.textContent;
    return { apart: b(over.querySelector('span')).left - b(over.querySelector('svg')).right, sign: b(over.querySelector('svg')).width, size: getComputedStyle(over).fontSize, faint: getComputedStyle(over).color === faint, under: b(one.querySelector('.mg-message-words')).top - b(over).bottom, over: b(over).top - (one.querySelector('.mg-message-head') ? b(one.querySelector('.mg-message-head')).bottom : b(one.querySelector('.mg-message-main')).top), order: words.indexOf('Pinned by') < words.indexOf('Message ') };
  }, [list, first]);
  said(near(at.sign, 11) && near(at.apart, 4) && at.faint && near(at.over, 1) && near(at.under, 2) && at.order, `who pinned it stands under who said it and over the words, a pin of ${at.sign} px, ${at.apart.toFixed(1)} px before faint words at ${at.size}, read in that order`);
  for (const light of [false, true]) {
    await page.evaluate((light) => document.documentElement.toggleAttribute('data-light', light), light);
    await pictures.look(page, `message-over${light ? '-light' : ''}`, { clip: await page.locator(box).boundingBox() });
  }
  await page.evaluate(() => document.documentElement.toggleAttribute('data-light', false));

  await pins([]);
  await scroll(1e6);
  await pins(['m39', 'm38']);
  const foot = await page.evaluate((list) => { const el = document.querySelector(list); return el.scrollHeight - el.scrollTop - el.clientHeight; }, list);
  said(foot < 1, `at its foot, the newest pinned, it stays at its foot (${foot.toFixed(1)} px from it)`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('messageover'));
