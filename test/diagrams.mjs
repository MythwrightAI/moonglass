// The Diagrams (moonglass-126, M8), measured as Mythwright's client draws a diagram (`views/diagram.tsx`,
// `pictures.css`): 8 px over and under; laid out down the page in layers, each thing on the third grey with the strong
// line round it or in its hue, the links in the dim ink; one across wider than its column drawn as large as it is and
// scrolled sideways; Open, Full screen and Code at its foot's right, 22 px tall at 12 px in the dim ink; Code showing what
// it was drawn from; one the app could not read left as its code with why under it. Opened whole by Enter on Open and by
// a press on it: panned and zoomed by the keys (= nearer, 0 to fit), Esc giving the keyboard back to Open. At flat the
// same. The shot `diagrams`.
//
//   node test/diagrams.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { build } from 'esbuild';
import { compareImages } from '../src/check/imagediff.mjs';
import { readPng } from '../src/check/png.mjs';
import { cutBox } from './cutbox.mjs';
import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, viewOpened, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('diagrams', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-diagrams';

async function open(tier, links) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1100 }, colorScheme: 'dark' });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  if (links) await page.route('**/main.js*', async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/flowchart (TD|LR)\n  accTitle:[^\n]+\n[^\\\x60]+/g,
      (_, direction) => `flowchart ${direction}\n${links}\n`);
    await route.fulfill({ response, body });
  });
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
  await palette('Open view: Diagrams');
  await viewOpened(page);
  // Its first stop shown takes the keyboard (moonglass-132): Open, not the full screen's Exit, hidden until full screen.
  const given = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForSelector(`${view} .mg-diagram-svg`);
  return { page, errors, given, palette };
}

const focused = (page) => page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');

for (const tier of ['full', 'flat']) {
  const { page, errors, given } = await open(tier);
  said(given === 'Open', `${tier}: opened from the palette, the view gives its first stop shown the keyboard (${given || 'none'})`);
  try {
    const at = await page.evaluate((view) => {
      const style = (one) => getComputedStyle(one);
      const ink = (value) => {
        const probe = document.createElement('span');
        probe.style.color = value;
        document.body.append(probe);
        const said = getComputedStyle(probe).color;
        probe.remove();
        return said;
      };
      const [down, across, failed] = [...document.querySelectorAll(`${view} .mg-diagram`)];
      const nodes = [...down.querySelectorAll('.mg-diagram-node')].map((one) => ({ id: one.dataset.id, box: one.getBoundingClientRect(), fill: style(one.querySelector('.mg-diagram-shape')).fill, stroke: style(one.querySelector('.mg-diagram-shape')).stroke, tone: one.dataset.tone }));
      const byId = Object.fromEntries(nodes.map((one) => [one.id, one]));
      const act = down.querySelector('.mg-diagram-act');
      const box = across.querySelector('.mg-diagram-box');
      return {
        margin: `${style(down).marginTop} ${style(down).marginBottom}`,
        layers: byId.frame.box.bottom < byId.paint.box.top && Math.abs(byId.paint.box.top - byId.wheels.box.top) < 1 && byId.check.box.top > byId.paint.box.bottom && byId.done.box.top > byId.check.box.bottom,
        grey: byId.check.fill === ink('var(--mg-switch-off)') && byId.check.stroke === ink('var(--mg-line-strong)') && !byId.check.tone,
        hues: [byId.frame.fill, byId.paint.fill, byId.wheels.fill],
        line: style(down.querySelector('.mg-diagram-line')).stroke === ink('var(--mg-dim)'),
        dashed: down.querySelectorAll('.mg-diagram-line[data-dashed]').length,
        words: down.querySelector('.mg-diagram-link-words')?.textContent,
        label: down.querySelector('.mg-diagram-svg').getAttribute('aria-label'),
        acts: [...down.querySelectorAll('.mg-diagram-act')].map((one) => one.textContent),
        act: { height: act.getBoundingClientRect().height, size: style(act).fontSize, ink: style(act).color === ink('var(--mg-dim)') },
        footRight: Math.abs(down.querySelector('.mg-diagram-foot').lastElementChild.getBoundingClientRect().right - down.getBoundingClientRect().right) < 1,
        clear: across.querySelector('.mg-diagram-link-words')?.textContent === 'inspected for strength' &&
          [down, across].every(drawing => [...drawing.querySelectorAll('.mg-diagram-link-words')].every(words => {
            const a = words.getBoundingClientRect();
            return [...drawing.querySelectorAll('.mg-diagram-shape')].every(shape => {
              const b = shape.getBoundingClientRect();
              return a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom;
            });
          })),
        scrolls: across.dataset.scrolls !== undefined && box.scrollWidth > box.clientWidth + 10,
        failed: failed.classList.contains('mg-diagram-failed') ? failed.querySelector('.mg-diagram-said').textContent : null,
        failedCode: Boolean(failed.querySelector('.mg-code')),
      };
    }, view);
    said(at.margin === '8px 8px' && at.layers && at.dashed === 1 && at.words === 'dry', `${tier}: a flow laid down the page in layers, 8 px over and under, its link's words and a dashed link back`);
    said(at.grey && at.line && at.hues.join() === 'rgb(57, 135, 229),rgb(217, 89, 38),rgb(25, 158, 112)', `${tier}: a thing on the third grey with the strong line round it, its links in the dim ink, and the first three hues of the eight in their order (${at.hues.join(' ')})`);
    said(at.label.startsWith('The body line: 5 things; Frame to Paint'), `${tier}: the diagram is said by its name and links: ${at.label.slice(0, 60)}…`);
    said(at.acts.join() === (at.acts.includes('Full screen') ? 'Open,Full screen,Code' : 'Open,Code') && Math.abs(at.act.height - 22) < 0.6 && at.act.size === '12px' && at.act.ink && at.footRight, `${tier}: ${at.acts.join(', ')} at its foot's right, ${at.act.height} px tall at ${at.act.size} in the dim ink`);
    said(at.clear, `${tier}: every arrow label clears every box`);
    said(at.scrolls, `${tier}: a diagram across, wider than its column, is drawn as large as it is and scrolled sideways`);
    said(at.failed === 'A link goes to ghost, which is not in the diagram.' && at.failedCode, `${tier}: one with a link to nothing is left as its code, why said under it: ${at.failed}`);
    if (tier === 'full') await pictures.look(page, 'diagrams', { clip: await page.locator(`${view} .mg-diagram >> nth=0`).boundingBox() });

    // Code by the keys, and back.
    const first = page.locator(`${view} .mg-diagram`).first();
    await first.locator('.mg-diagram-act:text-is("Code")').focus();
    await page.keyboard.press('Enter');
    const code = await first.locator('.mg-diagram-code').waitFor({ timeout: 5000 }).then(() => true, () => false);
    const codeSaid = code ? await first.locator('.mg-diagram-code').textContent() : '';
    await page.keyboard.press('Space');
    const codeGone = await first.locator('.mg-diagram-code').waitFor({ state: 'detached', timeout: 5000 }).then(() => true, () => false);
    said(code && codeSaid.includes('accTitle: The body line') && codeGone, `${tier}: Code shows what it was drawn from by Enter, and Space puts it away`);

    // Opened whole by Enter on Open: zoomed by =, fitted by 0, and Esc gives the keyboard back to Open.
    await first.locator('.mg-diagram-act:text-is("Open")').focus();
    await page.keyboard.press('Enter');
    const whole = '.mg-diagram-whole .mg-diagram-whole-box';
    const opened = await page.waitForSelector(whole, { timeout: 5000 }).then(() => true, () => false);
    // Opened, the keyboard is on the diagram, for its keys at once.
    const keysOn = await page.waitForFunction(() => document.activeElement?.classList.contains('mg-diagram-whole-box'), null, { timeout: 5000 }).then(() => true, () => false);
    const transform = () => page.evaluate(() => document.querySelector('.mg-diagram-whole-content')?.style.transform ?? '');
    await page.waitForFunction(() => /scale/.test(document.querySelector('.mg-diagram-whole-content')?.style.transform ?? ''), null, { timeout: 5000 }).catch(() => {});
    const fitted = await transform();
    await page.keyboard.press('=');
    await page.waitForFunction((was) => (document.querySelector('.mg-diagram-whole-content')?.style.transform ?? '') !== was, fitted, { timeout: 5000 }).catch(() => {});
    const nearer = await transform();
    await page.keyboard.press('0');
    await page.waitForFunction((was) => (document.querySelector('.mg-diagram-whole-content')?.style.transform ?? '') === was, fitted, { timeout: 5000 }).catch(() => {});
    const again = await transform();
    said(opened && keysOn && fitted !== '' && nearer !== fitted && again === fitted, `${tier}: Open by Enter opens it whole with the keyboard on it, = draws it nearer and 0 fits it again (${fitted} → ${nearer})`);
    await page.keyboard.press('Escape');
    const closed = await page.waitForSelector('.mg-diagram-whole', { state: 'detached', timeout: 5000 }).then(() => true, () => false);
    await page.waitForFunction(() => document.activeElement?.textContent?.trim() === 'Open', null, { timeout: 5000 }).catch(() => {});
    said(closed && (await focused(page)) === 'Open', `${tier}: Esc closes it, the keyboard back on Open`);

    // By the pointer: a press on the diagram opens it whole.
    await page.evaluate(() => document.activeElement?.blur());
    await first.locator('.mg-diagram-box').click();
    const pressed = await page.waitForSelector(whole, { timeout: 5000 }).then(() => true, () => false);
    await page.keyboard.press('Escape');
    await page.waitForSelector('.mg-diagram-whole', { state: 'detached', timeout: 5000 }).catch(() => {});
    said(pressed, `${tier}: a press on the diagram opens it whole`);
    await cutBox(page, page.locator(`${view} .mg-diagram-box`).nth(1), "diagram", said, tier === "full");
    said(errors.length === 0, `${tier}: no error${errors.length ? `: ${errors.join('; ')}` : ''}`);
  } catch (error) {
    said(false, `${tier}: the check ran to its end: ${error.stack ?? error}`);
  } finally {
    await page.close();
  }
}
// A hollow role in the company keeps its hue at the edge and the page's ink inside.
for (const tier of ['full', 'flat']) {
  const { page, palette } = await open(tier);
  const company = page.locator(`${view} .mg-diagram`).last();
  for (const light of [false, true]) {
    if (light) {
      await palette('Theme: light');
      await page.waitForSelector('html[data-light]');
    }
    async function check(box, where) {
      const at = await box.locator('[data-id="buyer"][data-hollow]').evaluate(node => {
        const shape = getComputedStyle(node.querySelector('rect'));
        const words = getComputedStyle(node.querySelector('text'));
        const probe = document.createElement('span');
        probe.style.color = 'var(--mg-text)';
        document.body.append(probe);
        const ink = getComputedStyle(probe).color;
        probe.remove();
        const owner = node.ownerSVGElement.querySelector('[data-id="owner"] rect');
        return { dash: shape.strokeDasharray, filled: getComputedStyle(owner).strokeDasharray, fill: shape.fill, width: shape.strokeWidth, stroke: shape.stroke, words: words.fill, ink };
      }, undefined, { timeout: 3000 });
      const hue = light ? 'color(srgb 0.592157 0.413333 0.0345098)' : 'rgb(201, 133, 0)';
      said(at.filled === 'none', `${tier} ${where} filled Owner has no dash`);
      said(at.dash === '5px, 4px' && at.fill === 'none' && at.width === '1.5px' && at.words === at.ink && at.stroke === hue,
        `${tier} ${light ? 'light' : 'dark'} ${where} Buyer ${JSON.stringify(at)}`);
    }
    await company.scrollIntoViewIfNeeded();
    await check(company, 'page');
    if (tier === 'full') await company.locator('.mg-diagram-svg').screenshot({ path: `test/out/company-${light ? 'light' : 'dark'}.png` });
    await company.locator('.mg-diagram-act:text-is("Open")').click();
    await check(page.locator('.mg-diagram-whole-box'), 'whole');
    await page.keyboard.press('Escape');
    await page.locator('.mg-diagram-whole-box').waitFor({ state: 'detached' });
    const full = company.locator('.mg-diagram-act:text-is("Full screen")');
    if (await full.count()) {
      await full.click();
      await check(company.locator('[data-full]'), 'full screen');
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.fullscreenElement);
    }
  }
  await page.close();
}

// Exercise the demo's renderer with the same links in both directions of layout.
const links = `a[Start] -- antidisestablishment --> b[Review]
b -- try --> a
b -- end --> c[Done]
a -- skip --> c`;
const { page: drawing } = await open('full', links);
for (const [index, direction] of ['down', 'across'].entries()) {
  const svg = drawing.locator(`${view} .mg-diagram-svg`).nth(index);
  const clear = await svg.evaluate(root => {
    const all = selector => [...root.querySelectorAll(selector)];
    const bounds = (el, painted = true) => {
      const { x, y, width, height } = el.getBBox();
      const pad = painted ? parseFloat(getComputedStyle(el).strokeWidth) / 2 : 0;
      return { left: x - pad, top: y - pad, right: x + width + pad, bottom: y + height + pad };
    };
    // The marker's tip is the last point. Rotate its two rear corners along the last segment.
    const marker = root.querySelector('marker');
    const heads = all('.mg-diagram-line').map(line => {
      const points = [...line.points];
      const { x, y } = points.at(-1);
      const prev = points.at(-2);
      const angle = Math.atan2(y - prev.y, x - prev.x);
      const unit = parseFloat(getComputedStyle(line).strokeWidth);
      const length = marker.markerWidth.baseVal.value * unit;
      const half = marker.markerHeight.baseVal.value * unit / 2;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const xs = [x, ...[-half, half].map(h => x - length * dx - h * dy)];
      const ys = [y, ...[-half, half].map(h => y - length * dy + h * dx)];
      return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
    });
    const labels = all('.mg-diagram-link-words');
    const boxes = all('.mg-diagram-shape').map(el => bounds(el));
    // Two outlines in the background colour may touch, but neither may cover the other's ink.
    const apart = (a, b) => a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom;
    return labels.length === 4 && heads.length === 4 && boxes.length === 3 &&
      labels.every(label => [...boxes, ...heads].every(b => apart(bounds(label), b)) &&
        labels.every(other => label === other || apart(bounds(label), bounds(other, false))));
  });
  said(clear, `${direction}: labels clear the arrowheads, boxes and each other on return and skipping links`);
  await svg.screenshot({ path: `test/out/arrows-${direction}.png` });
}
await drawing.close();

// Let the browser load a page with its column already narrow, including on reload.
// Both directions have a natural-size twin. Swap widths while open and compare the ink again.
const bundle = await build({ bundle: true, write: false, jsx: 'automatic', jsxImportSource: 'preact',
  stdin: { resolveDir: process.cwd(), contents: `
    import { h, render } from 'preact';
    import { DiagramView } from './src/preact/diagram.tsx';
    const nodes = ['Question', 'First opinion', 'Second opinion', 'Decision'].map(label => ({ id: label, label }));
    const edges = [[0,1],[0,2],[1,3],[2,3]].map(([a,b]) => ({
      from: nodes[a].id, to: nodes[b].id, label: a === 1 ? 'yes' : undefined
    }));
    render(['down','right'].flatMap(direction => [true,false].map(fit =>
      h('section', { class: direction + (fit ? ' fit' : '') },
        h(DiagramView, { diagram: { direction, nodes, edges } })))), document.body);
  ` }
});
for (const look of ['dark', 'light']) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 890 } });
  await page.route('**/diagram.js', route => route.fulfill({ contentType: 'text/javascript', body: bundle.outputFiles[0].text }));
  await page.route('**/diagram.html', route => route.fulfill({ contentType: 'text/html', body: `<!doctype html>
    <html data-theme="grid-iron" ${look === 'light' ? 'data-light="true"' : ''}>
    <link rel="stylesheet" href="/demo.css">
    <style>body { display: grid; grid-template-columns: 600px 600px; background: var(--mg-bg) }
      .down.fit { width: 230px } .right.fit { width: 350px }</style>
    <body><script src="/diagram.js"></script>` }));
  await page.goto(`${address}/diagram.html`);
  const first = new Map();
  async function compare(step) {
    for (const direction of ['down', 'right']) for (const fit of [true, false]) {
      const name = `${look}-${direction}-${fit ? 'fit' : 'natural'}`;
      const section = page.locator(`section.${direction}${fit ? '.fit' : ':not(.fit)'}`);
      const state = fit ? '[data-fitted]' : ':not([data-fitted]):not([data-scrolls])';
      const box = section.locator(`.mg-diagram${state} .mg-diagram-box`);
      const shot = await box.screenshot({ path: `test/out/diagram-${name}-${step}.png` });
      if (step === 'first') {
        first.set(name, shot);
        const sized = await box.locator('svg').evaluate(svg =>
          svg.width.baseVal.value === Math.min(svg.viewBox.baseVal.width, svg.parentElement.clientWidth));
        said(sized, `${name} sizes the SVG itself`);
      } else if (step === 'resize') {
        // The twin is in the other grid column. The rasterizer can shade sloping lines slightly differently there.
        const { differ } = compareImages(readPng(first.get(name)), readPng(shot));
        said(differ === 0, `${name} matches after resize (${differ} pixels differ beyond antialiasing)`);
      } else {
        said(shot.equals(first.get(name)), `${name} matches first opening after ${step}`);
      }
    }
  }
  await compare('first');
  for (let i = 1; i <= 10; i++) {
    await page.reload();
    await compare(`reload-${i}`);
  }
  await page.locator('section').evaluateAll(sections => sections.forEach(section => section.classList.toggle('fit')));
  await compare('resize');
  await page.locator('.fit .mg-diagram-words').first().click();
  const opened = await page.locator('.mg-diagram-whole-box').waitFor({ timeout: 5000 }).then(() => true, () => false);
  said(opened, `${look} pressing a fitted label opens the whole diagram`);
  await page.close();
}
// A company larger than the demo, in columns that can change while someone reads.
const companySource = `
  import { h, render } from 'preact';
  import { DiagramView } from './src/preact/diagram.tsx';
  const titles = ['Chief Executive Officer', 'Head of Product Design', 'Chief Financial Officer',
    'Director of Customer Operations', 'Head of Global Sales', 'Product Design Lead',
    'User Research Lead', 'Financial Planning Manager', 'Controllership', 'Customer Success Manager',
    'Head of Technical Support', 'Regional Sales Manager', 'Business Development Manager',
    'Senior Product Designer', 'User Research Associate', 'Financial Planning Analyst',
    'Customer Success Specialist', 'Technical Support Specialist', 'Regional Sales Associate', 'Business Development Associate'];
  const nodes = titles.map((label, i) => ({ label, id: String(i), hollow: i % 4 === 1 && 'open',
    shape: i === 1 ? 'diamond' : i % 3 ? 'box' : 'round' }));
  const edges = [0,0,0,0,1,1,2,2,3,3,4,4,5,6,7,9,10,11,12].map((p,i) => ({ from: String(p), to: String(i+1) }));
  const direction = location.hash.slice(1);
  window.show = (actions, failed = false) => render([false,true].map(wrap => h(DiagramView, {
    diagram: wrap && failed ? null : { nodes, edges, direction, name: 'Company' }, wrap,
    source: 'Company source', actions: wrap ? actions : undefined,
    opensAt: wrap ? direction === 'down' ? '0' : '7' : undefined })), document.body);
  window.show([]);
`;
const roles = await build({ bundle: true, write: false, jsx: 'automatic', jsxImportSource: 'preact',
  stdin: { resolveDir: process.cwd(), contents: companySource } });
for (const light of [false, true]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.route('**/roles.html', route => route.fulfill({ contentType: 'text/html', body: `<!doctype html>
    <html data-theme="grid-iron" ${light ? 'data-light="true"' : ''}><link rel="stylesheet" href="/demo.css">
    <style>body { margin:0; width:400px; background:var(--mg-bg) }</style>
    <body><script>${roles.outputFiles[0].text}</script>` }));
  for (const direction of ['down', 'right']) {
    await page.goto('about:blank');
    await page.goto(`${address}/roles.html#${direction}`);
    const boxes = page.locator('.mg-diagram-box');
    const changed = boxes.last();
    await changed.waitFor();
    const resize = width => page.evaluate(async width => {
      document.body.style.width = width + 'px';
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    }, width);
    for (const width of [400, 700, 1280]) {
      await resize(width);
      const [before, after] = await boxes.evaluateAll(list => list.map(box => box.querySelector('svg').viewBox.baseVal.width));
      said(before > width ? after < before : after === before, `${light ? 'light' : 'dark'} ${direction} at ${width}: ${before} to ${after}`);
      said(await changed.evaluate((box, id) => {
        const node = box.querySelector('[data-id="' + id + '"]').getBoundingClientRect();
        const centre = node.left + node.width / 2 - box.getBoundingClientRect().left + box.scrollLeft;
        const target = Math.max(0, Math.min(box.scrollWidth - box.clientWidth, centre - box.clientWidth / 2));
        return Math.abs(box.scrollLeft - target) < 1 && !scrollY && document.activeElement === document.body;
      }, direction === 'down' ? '0' : '7'), 'opens at the named role without moving the page or keyboard');
      said(await changed.evaluate(box => {
        const spans = [...box.querySelectorAll('tspan')];
        if (box.querySelector("svg").viewBox.baseVal.width < box.clientWidth && !spans.length) return true;
        return new Set(spans.map(span => span.closest("g").dataset.shape)).size === 3 && spans.every(span => {
          const shape = span.closest('g').querySelector('.mg-diagram-shape');
          const { x, y, width, height } = span.getBBox();
          return [x, x + width].every(a => [y, y + height].every(b => shape.isPointInFill(new DOMPoint(a, b))));
        });
      }), 'both lines clear the corners');
      if (width === 400 && direction === 'down') {
        for (const i of [0, 1]) await boxes.nth(i).screenshot({ path: `test/out/roles-${light ? 'light' : 'dark'}-${i}.png` });
        await page.evaluate(() => scrollTo(0, 0));
      }
    }
    await resize(400);
    if (direction === 'down') for (const tier of ['full', 'flat']) {
      const name = `company-focus-${light ? 'light' : 'dark'}-${tier}`;
      await page.evaluate(tier => { document.documentElement.dataset.tier = tier; }, tier);
      await page.locator('.mg-diagram-act').last().focus();
      const rest = readPng(await changed.screenshot());
      await page.keyboard.press('Tab');
      const ink = await changed.evaluate(box => {
        const probe = document.createElement('span');
        probe.style.color = 'var(--mg-focus-ink, var(--mg-accent))';
        box.append(probe);
        const rgb = getComputedStyle(probe).color.match(/\d+/g).map(Number);
        probe.remove();
        return rgb;
      });
      said(await changed.evaluate(el => el.matches(':focus-visible[data-fade-left][data-fade-right]') && el.clientWidth === 400),
        `${name} Tab reaches the masked drawing at 400px`);
      const sentence = await changed.locator('svg').getAttribute('aria-label');
      said(sentence && await changed.getAttribute('aria-description') === sentence, `${name} describes the company and its links`);
      const focused = readPng(await changed.screenshot({ path: `test/out/${name}.png` }));
      // The inset glow blends its ink with the ground. Count pixels closer to that ink than to their resting colour.
      let marked = 0;
      for (let x = 28; x < rest.width - 28; x++) {
        const rgb = focused.data.subarray(x * 4, x * 4 + 3);
        const distance = colour => rgb.reduce((sum, v, i) => sum + Math.abs(v - colour[i]), 0);
        if (distance(ink) < distance(rest.data.subarray(x * 4))) marked++;
      }
      said(marked >= 300, `${name} has ${marked} pixels of focus ink along the top`);
    }
    await changed.evaluate(box => new Promise(resolve => {
      box.addEventListener('scroll', () => resolve(), { once: true });
      box.scrollLeft = 51;
    }));
    await resize(500);
    said(await changed.evaluate(box => box.scrollLeft === 51), 'a hand scroll survives resizing');
  }
  const company = page.locator('.mg-diagram').last();
  const box = company.locator('.mg-diagram-box');
  const show = actions => page.evaluate(list => window.show(list), actions);
  const look = light ? 'light' : 'dark';
  for (const actions of [undefined, ['open'], ['full'], ['code'], ['code', 'open'], []]) {
    await show(actions);
    const expected = ['open', 'full', 'code'].filter(key => !actions || actions.includes(key))
      .map(key => ({ open: 'Open', full: 'Full screen', code: 'Code' })[key]);
    const labels = await company.locator('.mg-diagram-act').allTextContents();
    said(labels.join() === expected.join() && await company.locator('.mg-diagram-foot').count() === Number(!!expected.length),
      `${look} ${actions?.join() ?? 'default'} draws [${expected}]`);
    said(await box.evaluate((el, button) => button
      ? el.matches('[role="button"][aria-label="Open Company whole"][tabindex="0"]')
      : !el.hasAttribute('role') && !el.hasAttribute('tabindex') && !el.hasAttribute('aria-description'), !expected.includes('Open')),
      'only a drawing without Open is a button');
  }
  await page.locator('.mg-diagram-act').last().focus();
  await page.keyboard.press('Tab');
  said(await box.evaluate(el => el === document.activeElement), 'Tab reaches the drawing');
  for (const key of ['Enter', 'Space', 'click']) {
    if (key === 'click') {
      await box.evaluate(el => el.blur());
      await box.click();
    } else await page.keyboard.press(key);
    await page.locator('.mg-diagram-whole-box:focus').waitFor({ timeout: 3000 });
    await page.keyboard.press('Escape');
    await page.locator('.mg-diagram-whole').waitFor({ state: 'detached' });
    said(await box.evaluate(el => document.activeElement === el), `${look} ${key} opens and Escape returns focus`);
  }
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.activeElement.scrollLeft > 51, null, { timeout: 3000 });
  await show(['code']);
  await company.locator('.mg-diagram-act').click();
  await company.locator('.mg-diagram-code').waitFor();
  await show(['full']);
  await company.locator('.mg-diagram-code').waitFor({ state: 'detached' });
  await company.locator('.mg-diagram-act').click();
  await company.locator('[data-full]').waitFor();
  await show([]);
  said(await box.getAttribute('role') === null && await box.getAttribute('aria-description') === null, 'no button on the full screen drawing');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.fullscreenElement);
  await page.evaluate(() => window.show([], true));
  said((await company.innerText()).includes('Company source'), 'unreadable diagram still shows its code');
  await page.close();
}
await browser.close();
process.exit(end('diagrams'));
