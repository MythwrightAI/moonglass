// A switch that is off, seen in every light look (moonglass-221): the kit's switches drawn over the demo, a property's plain, as a
// setting's line and before its words, and a settings line's, one on and one off of each. In each light look, read off the
// screen: the edge of one that is off stands out from its panel, and its knob from its ground, by three to one or more; one that
// is on is as it was; pressed, it turns. In the dark it is as it was. Its shot `switches-light`.
//
//   node test/switches.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('switches', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 }, colorScheme: 'light' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => {
    const { preact, jsx, hooks, kit } = window.moonglassParts;
    const cover = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'switches' }));
    cover.style.cssText = 'position:fixed;inset:0;z-index:60;padding:24px;background:var(--mg-panel-solid);color:var(--mg-text)';
    const h = (what, props) => jsx.jsx(what, props);
    const Shown = () => {
      const [on, set] = hooks.useState({ a: true, b: false });
      const turn = (one, to) => set((was) => ({ ...was, [one]: to }));
      const grid = { title: 'Switches', build: (make) => (make.toggle('On', () => on.a, (to) => turn('a', to)), make.toggle('Off', () => on.b, (to) => turn('b', to))) };
      return h('div', { style: { display: 'grid', gap: '20px', width: '320px' }, children: [undefined, 'setting', 'system'].map((look) => h('div', { 'data-part': look ?? 'plain', children: h(kit.PropertyView, { grid, look }) })).concat(h('div', { 'data-part': 'line', children: h(kit.SettingsLines, { label: 'Lines', groups: [{ id: 'g', lines: [{ id: 'on', label: 'On', on: on.a, press: () => turn('a', !on.a) }, { id: 'off', label: 'Off', on: on.b, press: () => turn('b', !on.b) }] }] }) })) });
    };
    preact.render(h(Shown, {}), cover);
  });
  await page.waitForSelector('#switches .mg-line-switch');

  // The colours on the screen, from a picture of each switch: its edge at the middle of its top, its knob and its ground.
  const read = async (part, index) => {
    const one = page.locator(`#switches [data-part="${part}"] :is(.mg-prop-switch, .mg-line-switch)`).nth(index);
    const at = await one.evaluate((el) => {
      const b = el.getBoundingClientRect();
      const k = el.querySelector('span').getBoundingClientRect();
      return { x: Math.floor(b.x) - 4, y: Math.floor(b.y) - 4, box: [b.x, b.y, b.width, b.height], knob: [k.x + k.width / 2, k.y + k.height / 2] };
    });
    const shot = await page.screenshot({ clip: { x: at.x, y: at.y, width: 40, height: 28 } });
    const ground = [at.knob[0] < at.box[0] + at.box[2] / 2 ? at.box[0] + at.box[2] - 8 : at.box[0] + 8, at.box[1] + at.box[3] / 2];
    return page.evaluate(
      async ({ data, points }) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
        const pen = canvas.getContext('2d');
        pen.drawImage(image, 0, 0);
        const colour = ([x, y]) => [...pen.getImageData(Math.floor(x), Math.floor(y), 1, 1).data].slice(0, 3);
        return Object.fromEntries(Object.entries(points).map(([name, point]) => [name, colour(point)]));
      },
      { data: shot.toString('base64'), points: Object.fromEntries(Object.entries({ panel: [at.x + 1, at.y + 1], edge: [at.box[0] + at.box[2] / 2, at.box[1] + 0.5], knob: at.knob, ground }).map(([name, [x, y]]) => [name, [x - at.x, y - at.y]])) },
    );
  };
  const light = (of) => of.map((one) => one / 255).map((one) => (one <= 0.03928 ? one / 12.92 : ((one + 0.055) / 1.055) ** 2.4)).reduce((sum, one, at) => sum + one * [0.2126, 0.7152, 0.0722][at], 0);
  const against = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
  const PARTS = ['plain', 'setting', 'system', 'line'];
  const wear = (look, isLight) =>
    page.evaluate(([look, isLight]) => {
      document.documentElement.dataset.theme = look;
      document.documentElement.toggleAttribute('data-light', isLight);
      return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    }, [look, isLight]);
  for (const look of ['grid-iron', 'rose-pine', 'tokyo-midnight', 'system', 'neutral', 'calm', 'moon']) {
    await wear(look, true);
    // What eases here: elsewhere on the page something may move for good.
    await page.evaluate(() => Promise.all(document.querySelector('#switches').getAnimations({ subtree: true }).map((one) => one.finished.catch(() => {}))));
    let least = { edge: Infinity, knob: Infinity };
    for (const part of PARTS) {
      const at = await read(part, 1);
      least = { edge: Math.min(least.edge, against(at.edge, at.panel)), knob: Math.min(least.knob, against(at.knob, at.ground)) };
    }
    said(least.edge >= 3 && least.knob >= 3, `${look}, light: a switch that is off stands out, its edge ${least.edge.toFixed(1)} to 1 and its knob ${least.knob.toFixed(1)} to 1`);
  }
  await wear('grid-iron', true);
  const before = await page.evaluate(() => getComputedStyle(document.querySelector('#switches [data-part="plain"] [aria-checked="true"]')).boxShadow);
  said(before === 'none', 'one that is on has no edge put round it');
  await pictures.look(page, 'switches-light', { clip: { x: 0, y: 0, width: 368, height: 360 } });
  await page.locator('#switches [data-part="plain"] .mg-prop-switch').nth(1).click();
  await page.waitForFunction(() => document.querySelectorAll('#switches [data-part="plain"] [aria-checked="true"]').length === 2, null, { timeout: 3000 }).catch(() => {});
  said((await page.locator('#switches [data-part="plain"] [aria-checked="true"]').count()) === 2, 'pressed, it is turned on');
  await page.locator('#switches [data-part="plain"] .mg-prop-switch').nth(1).click();
  await wear('grid-iron', false);
  const dark = await page.evaluate(() => getComputedStyle(document.querySelector('#switches [data-part="plain"] [aria-checked="false"]')).boxShadow);
  said(dark === 'none' || !dark.includes('inset'), 'in a dark look it is as it was');
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('switches'));
