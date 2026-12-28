// A switch that is off, seen in every light look (moonglass-221): the kit's switches drawn over the demo, a property's plain, as a
// setting's line and before its words, and a settings line's, one on and one off of each. In each light look, read off the
// screen: the edge of one that is off stands out from its panel, and its knob from its ground, by three to one or more; one that
// is on is as it was; pressed, it turns. In the dark it is as it was. Its shot `switches-light`.
//
// And a slider and a row of choices (moonglass-403), a panel of them and the backdrop's controls: in each light look, off
// the screen, the edges of the empty line and of the chosen one and the knob stand out by three to one, the knob 14 px in
// the middle of its line, and the keyboard is seen; in the dark each is drawn as it was. Its shot `controls-light`.
//
// And a playback bar's speeds (moonglass-405), open and in the list they fold into: read off the screen in each light look,
// as wide and as tall as in the dark, drawn in the dark as they were, and the keyboard seen on them.
//
//   node test/switches.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, waitForBadge } from '../src/check/browser.mjs';
import { ownPage } from './ownpage.mjs';

const address = await ownPage();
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

  // Sliders and rows of choices (moonglass-403): a panel of them, and the backdrop's controls, over the same page.
  await page.evaluate(() => {
    const { preact, jsx, kit } = window.moonglassParts;
    document.querySelector('#switches').remove();
    const cover = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'controls' }));
    cover.style.cssText = 'position:fixed;inset:0;z-index:60;padding:12px;background:var(--mg-panel-solid);color:var(--mg-text)';
    const values = new Map();
    const heard = new Set();
    const state = {
      get: (label, otherwise) => (values.has(label) ? values.get(label) : otherwise),
      init: (label, value) => values.has(label) || values.set(label, value),
      set: (label, value) => (values.set(label, value), heard.forEach((one) => one())),
      listen: (one) => (heard.add(one), () => heard.delete(one)),
      release() {},
      takeRelease: () => false,
      takePress: () => false,
    };
    const build = (ui) => {
      ui.slider('At its start', 0, 100, { init: 0 });
      ui.slider('In the middle', 0, 100, { init: 50 });
      ui.slider('At its end', 0, 100, { init: 100 });
      ui.choice('Of two', ['left', 'right']);
      ui.choice('Of four', ['one', 'two', 'three', 'four']);
    };
    cover.style.display = 'grid';
    cover.style.gridTemplateColumns = '340px';
    cover.style.alignContent = 'start';
    preact.render(jsx.jsx(kit.ImmediateView, { panel: { id: 'controls', title: 'Controls', build, state } }), cover);
  });
  await page.waitForSelector('#controls .mg-segments-mark');
  await page.keyboard.press('Alt+Shift+B');
  await page.waitForSelector('.mg-backdrop-controls');
  const turnOn = page.locator('.mg-backdrop-controls button:has-text("Turn it on")');
  if (await turnOn.count()) await turnOn.click();
  await page.waitForSelector('.mg-backdrop-knob input');

  const rest = () => page.evaluate(async () => {
    const all = ['#controls', '.mg-backdrop-controls'].flatMap((one) => document.querySelector(one).getAnimations({ subtree: true }));
    await Promise.all(all.map((one) => one.finished.catch(() => {})));
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  // The demo puts its own look back on the page whenever its panel is heard, which a backdrop's drawing has it do: what
  // is worn here is held until the next is.
  await page.evaluate(() => {
    const root = document.documentElement;
    window.worn = { theme: root.dataset.theme, light: false, tier: 'full' };
    window.holdWorn = () => {
      const { theme, light, tier } = window.worn;
      if (root.dataset.theme !== theme) root.dataset.theme = theme;
      if (root.hasAttribute('data-light') !== light) root.toggleAttribute('data-light', light);
      if (root.dataset.tier !== tier) root.dataset.tier = tier;
    };
    new MutationObserver(window.holdWorn).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-light', 'data-tier'] });
  });
  const dress = (worn) => page.evaluate((worn) => (Object.assign(window.worn, worn), window.holdWorn()), worn);
  const tier = (name) => dress({ tier: name });

  // What each is drawn with, the line and the knob being parts of the browser's own inside a slider.
  const client = await page.context().newCDPSession(page);
  await client.send('DOM.enable');
  await client.send('CSS.enable');
  const drawnWith = async () => {
    const { root } = await client.send('DOM.getDocument', { depth: -1, pierce: true });
    const all = [];
    const walk = (node) => (all.push(node), [...(node.children ?? []), ...(node.shadowRoots ?? [])].forEach(walk));
    walk(root);
    const has = (node, name, value) => node.attributes?.some((one, at) => at % 2 === 0 && one === name && node.attributes[at + 1].split(' ').includes(value));
    const within = (node, found) => {
      const under = [...(node.children ?? []), ...(node.shadowRoots ?? [])];
      return under.find(found) ?? under.map((one) => within(one, found)).find(Boolean);
    };
    const cover = all.find((node) => has(node, 'id', 'controls'));
    const input = within(cover, (node) => node.nodeName === 'INPUT');
    const line = within(input, (node) => has(node, 'id', 'track'));
    const row = within(cover, (node) => has(node, 'class', 'mg-segments'));
    const nodes = {
      line,
      knob: within(line, (node) => has(node, 'id', 'thumb')),
      row,
      mark: within(row, (node) => has(node, 'class', 'mg-segments-mark')),
      chosen: within(row, (node) => has(node, 'aria-checked', 'true')),
      other: within(row, (node) => has(node, 'aria-checked', 'false')),
    };
    const out = {};
    for (const [name, node] of Object.entries(nodes)) {
      const { computedStyle } = await client.send('CSS.getComputedStyleForNode', { nodeId: node.nodeId });
      const value = (property) => computedStyle.find((one) => one.name === property).value;
      out[name] = [`${value('background-color')} ${value('background-image')}`, `${value('border-top-width')} ${value('border-top-style')} ${value('border-top-color')}`, value('box-shadow'), value('color')];
    }
    return out;
  };
  // Read at 96a89453, before a light look's sheet for them: each part's ground, border, shadow and ink.
  const asItWas = ({ accent, ink, dim, raised, glow = 'none', mark = `${accent} 0px -2px 0px 0px inset` }) => {
    const part = (ground, shadow, colour) => [ground, `0px none ${colour}`, shadow, colour];
    const own = 'rgb(157, 150, 142)';
    const clear = 'rgba(0, 0, 0, 0) none';
    return {
      line: part(`rgba(0, 0, 0, 0) linear-gradient(90deg, ${accent} 0%, rgba(255, 255, 255, 0.1) 0px)`, 'none', own),
      knob: part('rgb(255, 255, 255) none', glow, own),
      row: part('rgba(0, 0, 0, 0.3) none', 'none', ink),
      mark: part(`${raised} none`, mark, ink),
      chosen: part(clear, 'none', ink),
      other: part(clear, 'none', dim),
    };
  };
  const gridIron = asItWas({ accent: 'rgb(220, 123, 50)', ink: 'rgb(233, 233, 233)', dim: 'rgb(165, 165, 165)', raised: 'rgb(27, 27, 27)' });
  const moon = { accent: 'rgb(70, 227, 255)', ink: 'rgb(231, 236, 251)', dim: 'rgb(139, 150, 185)', raised: 'rgb(26, 35, 64)' };
  const lit = 'color(srgb 0.27451 0.890196 1 /';
  const DARK_AS_IT_WAS = {
    'grid-iron full': gridIron,
    'grid-iron reduced': gridIron,
    'grid-iron flat': gridIron,
    'moon full': asItWas({ ...moon, glow: `${lit} 0.3) 0px 0px 0px 3px, ${lit} 0.9) 0px 0px 14px 0px`, mark: `${lit} 0.45) 0px 0px 0px 1px, ${lit} 0.35) 0px 0px 18px 0px` }),
    'moon reduced': asItWas(moon),
    'moon flat': asItWas(moon),
  };
  const darkNow = {};
  for (const look of ['grid-iron', 'moon']) {
    await dress({ theme: look, light: false });
    for (const one of ['full', 'reduced', 'flat']) {
      await tier(one);
      await rest();
      darkNow[`${look} ${one}`] = await drawnWith();
    }
  }
  for (const [name, now] of Object.entries(darkNow)) {
    const changed = Object.keys(now).filter((part) => JSON.stringify(now[part]) !== JSON.stringify(DARK_AS_IT_WAS[name][part]));
    said(changed.length === 0, `${name}, dark: the line, the knob, the row and the chosen one are drawn as they were (${changed.join(', ') || 'all'})`);
  }

  // Read off the screen: the rows down a column of it, and how each stands out from a ground.
  const colours = async (points) => {
    const shot = await page.screenshot({ caret: 'hide' });
    return page.evaluate(
      async ({ data, points }) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
        const pen = canvas.getContext('2d');
        pen.drawImage(image, 0, 0);
        return points.map(([x, y]) => [...pen.getImageData(Math.floor(x), Math.floor(y), 1, 1).data].slice(0, 3));
      },
      { data: shot.toString('base64'), points },
    );
  };
  const column = async (x, middle) => {
    const rows = Array.from({ length: 21 }, (_, at) => Math.floor(middle) - 10 + at);
    const [ground, ...read] = await colours([[x, rows[0]], ...rows.map((y) => [x, y])]);
    const seen = rows.filter((y, at) => against(read[at], ground) >= 3);
    return { most: Math.max(...read.map((one) => against(one, ground))), first: seen[0], last: seen.at(-1) };
  };
  await tier('full');
  for (const look of ['grid-iron', 'rose-pine', 'tokyo-midnight', 'system', 'neutral', 'calm', 'moon']) {
    await dress({ theme: look, light: true });
    await rest();
    const sliders = await page.locator('#controls .mg-slider input, .mg-backdrop-knob input').evaluateAll((all) =>
      all.map((input) => {
        const box = input.getBoundingClientRect();
        const fill = Number(input.closest('.mg-slider').style.getPropertyValue('--fill'));
        return { fill, x: box.x, right: box.right, knob: box.x + 7 + fill * (box.width - 14), middle: box.y + box.height / 2 };
      }),
    );
    let line = Infinity;
    let knob = Infinity;
    const off = [];
    for (const one of sliders) {
      const empty = one.right - one.knob - 7;
      if (empty > 12) for (const x of [one.knob + 7 + empty / 2, one.right - 4]) line = Math.min(line, (await column(x, one.middle)).most);
      const at = await column(one.knob, one.middle);
      knob = Math.min(knob, at.most);
      const tall = at.last - at.first + 1;
      const astray = (at.first + at.last + 1) / 2 - one.middle;
      if (at.first === undefined) off.push('one not seen');
      else if (!(tall >= 13 && tall <= 15 && Math.abs(astray) <= 1)) off.push(`${tall} px tall, its middle ${astray.toFixed(1)} px off`);
    }
    let edge = Infinity;
    for (const mark of await page.locator('#controls .mg-segments-mark').evaluateAll((all) => all.map((one) => one.getBoundingClientRect().toJSON()))) {
      const [x, y, left, middle] = [mark.x + 6, Math.round(mark.y), Math.round(mark.x), mark.y + mark.height / 2];
      const [above, top, before, side] = await colours([[x, y - 1], [x, y], [left - 1, middle], [left, middle]]);
      edge = Math.min(edge, against(top, above), against(side, before));
    }
    said(line >= 3 && knob >= 3 && edge >= 3, `${look}, light: the empty part of a slider's line is seen (${line.toFixed(1)} to 1), its knob (${knob.toFixed(1)}) and the edge of the chosen one (${edge.toFixed(1)})`);
    said(off.length === 0, `${look}, light: each knob is 14 px and in the middle of its line (${off.join('; ') || `${sliders.length} of them`})`);
  }
  await dress({ theme: 'grid-iron', light: true });
  await rest();
  await pictures.look(page, 'controls-light', { clip: { x: 0, y: 0, width: 364, height: 470 } });

  // The keyboard, on a slider and on a choice: a glow at full, a ring at flat.
  const seenOn = (what, pseudo) =>
    page.evaluate(([pseudo]) => {
      const at = pseudo ? document.activeElement.parentElement.querySelector('.mg-segments-mark') : document.activeElement;
      const style = getComputedStyle(at, pseudo);
      return { tag: document.activeElement.getAttribute('role') ?? document.activeElement.type, ring: style.outlineStyle !== 'none' && !/, 0\)$|transparent/.test(style.outlineColor), glow: style.boxShadow !== 'none' && !style.boxShadow.startsWith('rgba(0, 0, 0, 0) 0px 0px 0px 0px') };
    }, [pseudo]);
  for (const one of ['full', 'flat']) {
    await tier(one);
    await page.locator('#controls .mg-slider input').nth(1).focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await rest();
    const slider = await seenOn('slider', null);
    await page.locator('#controls .mg-segments [aria-checked="true"]').first().focus();
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.activeElement?.textContent === 'right');
    await rest();
    const choice = await seenOn('choice', '::after');
    const way = one === 'full' ? 'glow' : 'ring';
    said(slider.tag === 'range' && slider[way] && choice.tag === 'radio' && choice[way], `${one}, light: the keyboard is seen on a slider and on a choice, by its ${way}`);
    await page.keyboard.press('ArrowLeft');
    await page.waitForFunction(() => document.activeElement?.textContent === 'left');
  }

  // A playback bar's speeds (moonglass-405): one open, and one folded into its button with the list open.
  await page.keyboard.press('Alt+Shift+B');
  await page.waitForSelector('.mg-backdrop-controls', { state: 'detached' });
  await page.evaluate(() => {
    const { preact, jsx, kit } = window.moonglassParts;
    document.querySelector('#controls').remove();
    const cover = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'speeds' }));
    cover.style.cssText = 'position:fixed;inset:0;z-index:60;padding:24px;background:var(--mg-panel-solid);color:var(--mg-text)';
    let speed = 1;
    const heard = new Set();
    const model = { playing: () => false, play() {}, step() {}, speeds: [0.5, 1, 2, 4], speed: () => speed, setSpeed: (to) => ((speed = to), heard.forEach((one) => one())), listen: (one) => (heard.add(one), () => heard.delete(one)) };
    const bar = (part, width) => jsx.jsx('div', { 'data-part': part, style: { width, marginBottom: '60px' }, children: jsx.jsx(kit.TransportBar, { model }) });
    preact.render(jsx.jsxs('div', { children: [bar('open', '600px'), bar('folded', '150px')] }), cover);
  });
  await page.waitForSelector('#speeds [data-part="folded"] .mg-transport:is([data-transport="one"], [data-transport="bare"])');
  const openList = async () => {
    await page.locator('#speeds [data-part="folded"] .mg-speed-now').click();
    await page.waitForSelector('#speeds .mg-speed-popup [aria-checked="true"]');
    await page.evaluate(() => document.activeElement?.blur());
  };
  const restSpeeds = () => page.evaluate(async () => {
    await Promise.all(document.querySelector('#speeds').getAnimations({ subtree: true }).map((one) => one.finished.catch(() => {})));
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  const sizes = () => page.locator('#speeds :is(.mg-transport, .mg-speeds, .mg-speeds button, .mg-speed-now)').evaluateAll((all) =>
    all.map((one) => `${one.getBoundingClientRect().width.toFixed(2)}x${one.getBoundingClientRect().height.toFixed(2)}`).join(' '));
  await openList();
  const LISTS = { open: '#speeds [data-part="open"] .mg-speeds', list: '#speeds .mg-speed-popup .mg-speeds' };
  await tier('full');
  for (const look of ['grid-iron', 'rose-pine', 'tokyo-midnight', 'system', 'neutral', 'calm', 'moon']) {
    await dress({ theme: look, light: false });
    await restSpeeds();
    const darkSizes = await sizes();
    await dress({ theme: look, light: true });
    await restSpeeds();
    said((await sizes()) === darkSizes, `${look}, light: the bar and each speed are as wide and as tall as in the dark`);
    for (const [name, list] of Object.entries(LISTS)) {
      const boxes = await page.locator(`${list} button`).evaluateAll((all) => all.map((one) => ({ ...one.getBoundingClientRect().toJSON(), chosen: one.getAttribute('aria-checked') === 'true' })));
      let ink = Infinity;
      let edge = Infinity;
      for (const box of boxes) {
        const inside = [];
        for (let y = Math.ceil(box.y) + 2; y < box.y + box.height - 3; y++) for (let x = Math.ceil(box.x) + 4; x < box.x + box.width - 4; x++) inside.push([x, y]);
        const middle = box.x + box.width / 2;
        const [ground, above, top, ...words] = await colours([[box.x + 3, box.y + box.height / 2], [middle, Math.round(box.y) - 1], [middle, Math.round(box.y)], ...inside]);
        ink = Math.min(ink, Math.max(...words.map((one) => against(one, ground))));
        if (box.chosen) edge = Math.min(against(top, above), against(top, ground));
      }
      said(ink >= 4.5 && edge >= 3, `${look}, light, ${name}: every speed can be read (${ink.toFixed(1)} to 1) and the edge of the chosen one is seen (${edge.toFixed(1)})`);
    }
  }

  // In the dark, as the lane was at c562bbb3: the row's ground, the chosen one's ground and shadow, another's, and the inks.
  const speedsDrawn = () => page.evaluate((lists) => Object.values(lists).map((list) => {
    const of = (selector) => {
      const style = getComputedStyle(document.querySelector(selector));
      return [style.backgroundColor, style.boxShadow, style.color];
    };
    return [of(list)[0], of(`${list} [aria-checked="true"]`), of(`${list} [aria-checked="false"]`)];
  }), LISTS);
  const speedsWere = ({ accent, ink, faint, raised, mark = `${accent} 0px -2px 0px 0px inset` }) => {
    const one = ['rgba(0, 0, 0, 0.25)', [`${raised}`, mark, ink], ['rgba(0, 0, 0, 0)', 'none', faint]];
    return [one, one];
  };
  const ironSpeeds = speedsWere({ accent: 'rgb(220, 123, 50)', ink: 'rgb(233, 233, 233)', faint: 'rgb(111, 111, 111)', raised: 'rgb(27, 27, 27)' });
  const moonSpeeds = { ...moon, faint: 'rgb(90, 100, 136)' };
  const SPEEDS_WERE = {
    'grid-iron full': ironSpeeds,
    'grid-iron reduced': ironSpeeds,
    'grid-iron flat': ironSpeeds,
    'moon full': speedsWere({ ...moonSpeeds, mark: `${lit} 0.45) 0px 0px 0px 1px, ${lit} 0.35) 0px 0px 18px 0px` }),
    'moon reduced': speedsWere(moonSpeeds),
    'moon flat': speedsWere(moonSpeeds),
  };
  for (const look of ['grid-iron', 'moon']) {
    for (const one of ['full', 'reduced', 'flat']) {
      await dress({ theme: look, light: false, tier: one });
      await restSpeeds();
      const now = JSON.stringify(await speedsDrawn());
      const same = now === JSON.stringify(SPEEDS_WERE[`${look} ${one}`]);
      said(same, `${look} ${one}, dark: the speeds are drawn as they were${same ? '' : ` (${now})`}`);
    }
  }

  // The keyboard on the chosen speed and on another, in the bar and in the list.
  await dress({ theme: 'grid-iron', light: true });
  await page.locator('#speeds [data-part="folded"] .mg-speed-now').click();
  await page.waitForSelector('#speeds .mg-speed-popup', { state: 'detached' });
  const focused = () => page.evaluate(() => {
    const at = document.activeElement;
    const style = getComputedStyle(at);
    return { words: at.textContent, chosen: at.getAttribute('aria-checked') === 'true', shadow: style.boxShadow, ring: style.outlineStyle !== 'none' && !/, 0\)$|transparent/.test(style.outlineColor) };
  });
  const atRest = (list) => page.locator(`${list} [aria-checked="true"]`).evaluate((one) => getComputedStyle(one).boxShadow);
  const hasEdge = (shadow) => /0px 0px 0px 1px inset/.test(shadow);
  for (const one of ['full', 'flat']) {
    await tier(one);
    await restSpeeds();
    const rested = await atRest(LISTS.open);
    await page.locator(`${LISTS.open} [aria-checked="true"]`).focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await restSpeeds();
    const chosen = await focused();
    await page.keyboard.press('Tab');
    await restSpeeds();
    const other = await focused();
    await page.locator('#speeds [data-part="folded"] .mg-speed-now').focus();
    await page.keyboard.press('Enter');
    await page.waitForSelector('#speeds .mg-speed-popup [aria-checked="true"]:focus');
    await restSpeeds();
    const listed = await focused();
    await page.keyboard.press('Escape');
    await page.waitForSelector('#speeds .mg-speed-popup', { state: 'detached' });
    const seen = (at) => (one === 'full' ? at.shadow !== 'none' && (!at.chosen || at.shadow !== rested) : at.ring);
    said(chosen.chosen && !other.chosen && listed.chosen && [chosen, other, listed].every(seen), `${one}, light: the keyboard is seen on the chosen speed, on another and in the list, by its ${one === 'full' ? 'glow' : 'ring'}`);
    said(hasEdge(rested) && hasEdge(chosen.shadow) && hasEdge(listed.shadow), `${one}, light: the chosen speed keeps its edge with the keyboard`);
  }
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('switches'));
