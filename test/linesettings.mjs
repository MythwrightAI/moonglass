// Switch settings as a settings section's lines draw them (gap 177), on the demo's Line settings in its grid iron look:
// the label in the words' ink at 12 px and 600 on 17.4, growing, the switch 30 by 18 px at the line's end with its
// knob 14 px, on in the words' ink with the ground's knob, off on the look's third grey with a strong line round it;
// a switch turned by a press and by the keys. Its shot `switch-setting`.
//
//   node test/linesettings.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('linesettings', said);
const browser = await launch();
const view = '.mg-view:not([hidden]) .demo-linesettings';
const near = (a, b, by = 0.5) => Math.abs(a - b) <= by;

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, colorScheme: 'dark' });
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
  await palette('Open view: Line settings');
  await page.waitForSelector(`${view} .mg-prop-switch`);
  // The view is given the keyboard a frame after it is drawn (decision 0056), which a busy machine may hold back past the
  // reading and the blur below: wait for it, so the blur lets go of it and nothing takes it after (the group round
  // the view would be drawn with its focus edge in the shot).
  await page.waitForFunction((view) => {
    const shown = document.querySelector(view)?.closest('[data-view]');
    return Boolean(shown && shown.contains(document.activeElement));
  }, view, { timeout: 5000 });
  await page.evaluate(() => document.activeElement?.blur());

  const read = () =>
    page.evaluate((view) => {
      const box = (one) => {
        const b = one.getBoundingClientRect();
        const s = getComputedStyle(one);
        return { top: b.top, left: b.left, right: b.right, width: b.width, height: b.height, size: s.fontSize, line: s.lineHeight, weight: s.fontWeight, colour: s.color, ground: s.backgroundColor, ring: s.boxShadow };
      };
      const ink = (value) => {
        const probe = document.createElement('span');
        probe.style.color = value;
        document.body.append(probe);
        const said = getComputedStyle(probe).color;
        probe.remove();
        return said;
      };
      const parts = [...document.querySelectorAll(`${view} .demo-linesettings-part`)].map((part) => ({
        part: box(part),
        line: box(part.querySelector('.mg-prop')),
        label: box(part.querySelector('.mg-prop-label')),
        switch: box(part.querySelector('.mg-prop-switch')),
        knob: box(part.querySelector('.mg-prop-switch span')),
        on: part.querySelector('.mg-prop-switch').getAttribute('aria-checked'),
      }));
      return { text: ink('var(--mg-text)'), ground: ink('var(--mg-bg)'), strong: ink('var(--mg-line-strong)'), column: box(document.querySelector(view)), parts };
    }, view);

  let at = await read();
  const [on, off] = at.parts;
  said(near(at.column.width, 388), `the settings are ${at.column.width} px wide, as the app gives them`);
  said(on.label.size === '12px' && on.label.line === '17.4px' && on.label.weight === '600' && on.label.colour === at.text, `a setting's label at ${on.label.size} and ${on.label.weight} on ${on.label.line} in the words' ink`);
  said(near(on.switch.width, 30) && near(on.switch.height, 18) && near(on.knob.width, 14) && near(on.knob.height, 14), `its switch ${on.switch.width} by ${on.switch.height} px with a knob of ${on.knob.width}`);
  said(near(on.switch.right, on.part.right) && near(on.line.height, 18), `the switch at the line's end (${on.switch.right} against ${on.part.right}), the line ${on.line.height} px tall`);
  said(on.on === 'true' && on.switch.ground === at.text && on.knob.ground === at.ground && on.switch.ring === 'none', `on, the switch is in the words' ink (${on.switch.ground}) with the ground's knob, no accent`);
  said(off.on === 'false' && off.switch.ground === 'rgb(38, 38, 38)' && off.knob.ground === at.text && off.switch.ring.includes(at.strong), `off, it is on the look's third grey (${off.switch.ground}) with a strong line round it and the words' knob`);
  said(near(on.knob.left - on.switch.left, 14) && near(off.knob.left - off.switch.left, 2), `the knob stands at the right when on (${on.knob.left - on.switch.left}) and the left when off (${off.knob.left - off.switch.left})`);
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(1590, 990);
  await pictures.look(page, 'switch-setting', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  await page.click(`${view} .demo-linesettings-part:nth-child(2) .mg-prop-switch`);
  await page.waitForFunction((view) => document.querySelector(`${view} .demo-linesettings-part:nth-child(2) .mg-prop-switch`)?.getAttribute('aria-checked') === 'true', view, { timeout: 5000 });
  said(true, 'a press turns a switch on');
  await page.focus(`${view} .demo-linesettings-part:nth-child(1) .mg-prop-switch`);
  await page.keyboard.press('Space');
  await page.waitForFunction((view) => document.querySelector(`${view} .demo-linesettings-part:nth-child(1) .mg-prop-switch`)?.getAttribute('aria-checked') === 'false', view, { timeout: 5000 });
  // The ground eases over the kit's short while: what the check names is waited for, never a while (0050).
  const drawn = await page
    .waitForFunction(
      (view) => {
        const [one, two] = [...document.querySelectorAll(`${view} .mg-prop-switch`)].map((it) => getComputedStyle(it).backgroundColor);
        return one === 'rgb(38, 38, 38)' && two === 'rgb(233, 233, 233)';
      },
      view,
      { timeout: 5000 },
    )
    .then(() => true, () => false);
  said(drawn, 'Space turns the other off, each drawn as it now is');
  said((await unreachable(page)).length === 0, `every command of the demo has a key or the palette (${(await unreachable(page)).join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n').slice(0, 3).join(' '));
} finally {
  await browser.close();
}
process.exit(end('linesettings'));
