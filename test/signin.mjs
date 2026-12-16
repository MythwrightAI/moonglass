// The sign-in page (moonglass-10), on the demo's Sign in (Alt+Shift+F): a page of its own on the bare ground, the box a
// little above the middle and square; its head, what is said first, the first field given the keyboard; a wrong password
// refused in a sentence in the error ink with what was written kept, the button waiting meanwhile; the ways chosen by
// the keys, the refusal let go; a register refused and then let in; a spent link pasted into the bar refused; a box's
// width and room by tokens. Its shot `signin-page` is held to a baseline.
//
//   node test/signin.mjs [address] [--accept]   the address defaults to http://127.0.0.1:7791 (./serve first)

import { baselines } from '../src/check/baseline.mjs';
import { launch, reporter, unreachable, waitForBadge } from '../src/check/browser.mjs';

const address = process.argv.slice(2).find((one) => !one.startsWith('--')) ?? 'http://127.0.0.1:7791';
const { said, end } = reporter();
const pictures = baselines('signin', said);
const browser = await launch();

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`${address}/?still&tier=full`);
  await waitForBadge(page, '.line-badge');
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Alt+Shift+F');
  const view = '.mg-view:not([hidden]) .mg-signin';
  await page.waitForSelector(`${view} .mg-signin-box`, { timeout: 5000 });
  const typed = (name) => page.locator(`${view} input[name="${name}"]`);
  const focused = () => page.evaluate(() => document.activeElement?.getAttribute('name'));
  await page.waitForFunction(() => document.activeElement?.getAttribute('name') === 'email', null, { timeout: 3000 }).catch(() => {});

  // The page: the bare ground, the box square and a little above the middle, its head and what is said first.
  const laid = await page.evaluate((view) => {
    const root = document.querySelector(view);
    const box = root.querySelector('.mg-signin-box');
    const [r, b] = [root, box].map((one) => one.getBoundingClientRect());
    const css = getComputedStyle(box);
    const title = getComputedStyle(root.querySelector('.mg-signin-title'));
    return {
      width: Math.round(b.width),
      centred: Math.abs(b.left - r.left - (r.right - b.right)) < 1,
      above: b.top - r.top < r.bottom - b.bottom,
      corner: css.borderTopLeftRadius,
      square: (() => {
        const probe = document.createElement('div');
        probe.style.borderTopLeftRadius = 'var(--mg-radius)';
        document.body.append(probe);
        const radius = getComputedStyle(probe).borderTopLeftRadius;
        probe.remove();
        return radius;
      })(),
      pad: css.paddingTop,
      title: `${root.querySelector('.mg-signin-title').textContent} ${title.fontSize}/${title.fontWeight}`,
      intro: root.querySelector('.mg-signin-intro').textContent.startsWith('To begin, run factory open'),
      ways: [...root.querySelectorAll('.mg-segmented [role="radio"]')].map((one) => `${one.textContent}${one.getAttribute('aria-checked') === 'true' ? '*' : ''}`),
      fields: [...root.querySelectorAll('.mg-signin-form .mg-field-label')].map((one) => one.textContent.trim()),
      label: getComputedStyle(root.querySelector('.mg-signin-form .mg-field-label')).fontSize,
      button: Math.round(root.querySelector('.mg-signin-send').getBoundingClientRect().height),
      gap: css.rowGap,
    };
  }, view);
  said(laid.width === 420 && laid.centred && laid.above && laid.corner === laid.square && laid.pad === '22px' && laid.gap === '14px', `a box ${laid.width} px wide in the middle, a little above it, ${laid.pad} in, its parts ${laid.gap} apart, square as the kit's corners (${laid.corner}), as Mythwright's`);
  said(laid.label === '12px' && laid.button === 34, `labels at ${laid.label} and a ${laid.button} px button, as Mythwright's`);
  said(laid.title === 'Vehicle Factory 20px/650' && laid.intro && laid.ways.join() === 'Sign in*,Register' && laid.fields.join() === 'Email,Password', `its head (${laid.title}), what is said first, the ways (${laid.ways.join(', ')}) and the fields (${laid.fields.join(', ')})`);
  said((await focused()) === 'email', `the first field has the keyboard as it is drawn (${await focused()})`);

  // A wrong password: the button waits, then the refusal in a sentence in the error ink, what was written kept.
  await page.keyboard.type('owner@example.org');
  await page.keyboard.press('Tab');
  await page.keyboard.type('wrong one');
  await page.keyboard.press('Enter');
  const waiting = await page.evaluate((view) => document.querySelector(`${view} .mg-signin-send`).textContent, view);
  await page.waitForSelector(`${view} .mg-signin-problem`, { timeout: 3000 }).catch(() => {});
  const refused = await page.evaluate((view) => {
    const problem = document.querySelector(`${view} .mg-signin-problem`);
    const probe = document.createElement('span');
    probe.style.color = 'var(--mg-error)';
    document.body.append(probe);
    const ink = getComputedStyle(probe).color;
    probe.remove();
    return { words: problem?.textContent, role: problem?.getAttribute('role'), ink: problem && getComputedStyle(problem).color === ink, button: document.querySelector(`${view} .mg-signin-send`).textContent };
  }, view);
  said(waiting === 'One moment' && refused.words === 'That email and password do not match an account here.' && refused.role === 'alert' && refused.ink && refused.button === 'Sign in' && (await typed('email').inputValue()) === 'owner@example.org', `the button waits (${waiting}), then the refusal as a sentence in the error ink (${refused.words}), what was written kept`);
  await pictures.look(page, 'signin-page', { mask: ['.mg-topbar .mg-spark', '.mg-toasts'] });

  // The ways by the keys: Register's fields, the refusal let go; a refused invitation, then a good one let in.
  await page.locator(`${view} .mg-segmented [aria-checked="true"]`).focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector(`${view} input[name="invite"]`, { timeout: 3000 }).catch(() => {});
  const register = await page.evaluate((view) => ({ fields: [...document.querySelectorAll(`${view} .mg-signin-form .mg-field-label`)].map((one) => one.textContent.trim()), problem: document.querySelector(`${view} .mg-signin-problem`) !== null, said: document.querySelector(`${view} .mg-signin-said`).textContent }), view);
  said(register.fields.join() === 'Email,Name,Password,Invitation code' && !register.problem && register.said.startsWith('Or register'), `→ chooses Register: its fields (${register.fields.join(', ')}) and words, the refusal let go`);
  await typed('name').fill('Ana');
  await typed('password').fill('a long password');
  await typed('invite').fill('INV-0');
  await page.locator(`${view} .mg-signin-send`).click();
  await page.waitForSelector(`${view} .mg-signin-problem`, { timeout: 3000 }).catch(() => {});
  const badInvite = await page.locator(`${view} .mg-signin-problem`).textContent().catch(() => '');
  await typed('invite').fill('INV-1');
  await page.locator(`${view} .mg-signin-send`).click();
  const welcomed = await page.waitForFunction(() => [...document.querySelectorAll('.mg-toast-text')].some((one) => one.textContent === 'Welcome, Ana'), null, { timeout: 3000 }).then(() => true, () => false);
  said(badInvite.startsWith('That invitation has been used') && welcomed, `an invitation refused (${badInvite}), a good one let in`);

  // A spent one-time link pasted into the bar: refused in a sentence at the top.
  await page.evaluate(() => (location.hash = '#once=spent'));
  await page.waitForSelector(`${view} .mg-signin-refused`, { timeout: 3000 }).catch(() => {});
  const spent = await page.locator(`${view} .mg-signin-refused`).textContent().catch(() => '');
  said(spent === 'That link has been used already. Run the command again for a new one.', `a spent link in the bar refused (${spent})`);

  // The box's width, room and gap by tokens, and its corners by the app.
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'signin-width': 380, 'signin-pad': 18, 'signin-gap': 10 }));
  await page.evaluate(() => document.documentElement.style.setProperty('--mg-radius-signin', '12px'));
  const tuned = await page.evaluate((view) => {
    const box = document.querySelector(`${view} .mg-signin-box`);
    const css = getComputedStyle(box);
    return { width: Math.round(box.getBoundingClientRect().width), pad: css.paddingTop, gap: css.rowGap, corner: css.borderTopLeftRadius };
  }, view);
  await page.evaluate(() => document.documentElement.style.removeProperty('--mg-radius-signin'));
  await page.evaluate(() => window.moonglassDemo.app.tokens.apply({ 'least-words': 0 }, { whole: true }));
  said(tuned.width === 380 && tuned.pad === '18px' && tuned.gap === '10px' && tuned.corner === '12px', `by tokens: ${tuned.width} px wide, ${tuned.pad} in, ${tuned.gap} apart; corners by the app (${tuned.corner})`);

  // Gap 204, in Mythwright's grid iron: a field as tall as its words and room (32.85 px), Sign in 34 px whatever height
  // the look gives a button, and the ways as Mythwright's pills, 24 px in a row of 30.
  await page.keyboard.press('Control+k');
  await page.waitForSelector('.mg-palette-field');
  await page.keyboard.type('Look: grid-iron');
  await page.waitForFunction(() => document.querySelector('.mg-palette:not([data-presence="leaving"]) .mg-palette-list [aria-selected="true"] span')?.textContent === 'Look: grid-iron', null, { timeout: 5000 });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'grid-iron');
  const iron = await page.evaluate((view) => {
    const height = (selector) => document.querySelector(`${view} ${selector}`).getBoundingClientRect().height;
    return { field: height('.mg-signin-form input'), send: height('.mg-signin-send'), choice: height('.mg-signin-ways [role="radio"]'), ways: height('.mg-signin-ways .mg-segmented') };
  }, view);
  said(Math.abs(iron.field - 32.85) < 0.1 && iron.send === 34 && iron.choice === 24 && iron.ways === 30, `in grid iron a field is ${iron.field.toFixed(2)} px tall, Sign in ${iron.send} and the ways ${iron.choice} in ${iron.ways}, as Mythwright's`);

  const left = await unreachable(page);
  said(left.length === 0, `every command has keys (${left.join(', ') || 'none left'})`);
  said(errors.length === 0, `no page errors (${errors.join('; ') || 'none'})`);
} catch (error) {
  said(false, error.message.split('\n')[0]);
} finally {
  await browser.close();
}
process.exit(end('signin'));
