import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { APPEARANCE_NAMES, APPEARANCES, appearanceOf, appearanceWords, KIT_APPEARANCE_WORDS, applyLight, hasLight, isLight, LIGHT_THEMES, nextAppearance, LOOK_SETTINGS, lookRefusal, lookSaid, lookTokens, rowHeight, scaleOf, STACKS, USUAL, wordOf } from '../src/core/looks.ts';
import { checkTokens, cssValueOf, KIT_TOKENS, Tokens } from '../src/core/tokens.ts';
import { THEMES } from '../src/core/tiers.ts';

const root = join(import.meta.dirname, '..');

test('a look that says nothing comes to every token as usual, so applying it puts back what an earlier look changed', () => {
  assert.deepEqual(lookTokens(null), { letters: 'usual', size: 1, density: 1, round: 1 });
  assert.deepEqual(lookTokens({}), lookTokens(undefined));
});

test("each of Mythwright's words comes to the value its client gives it, and corners keep moon glass's nearly square usual", () => {
  assert.deepEqual(lookTokens({ size: 'largest', density: 'compact' }), { letters: 'usual', size: 1.2, density: 0.8, round: 1 });
  assert.deepEqual(lookTokens({ size: 'smaller', density: 'roomy', corners: 'square', letters: 'mono' }), { letters: 'mono', size: 0.9, density: 1.25, round: 0 });
  // Mythwright's own corner (7 px) is moon glass's round: 3.5 times the usual 2 px.
  assert.equal(lookTokens({ corners: 'round' }).round, 3.5);
});

test('every value a look comes to is one its token takes', () => {
  for (const setting of LOOK_SETTINGS) {
    for (const word of setting.words) {
      const { refused } = checkTokens(KIT_TOKENS, { [setting.token]: word.value });
      assert.deepEqual(refused, [], `${setting.setting} ${word.word}`);
    }
    assert.ok(setting.words.some((one) => one.word === USUAL), `${setting.setting} has a usual word`);
  }
});

test("a look that is not one is refused in a sentence, as Mythwright's client says it", () => {
  assert.equal(lookRefusal(null), null);
  assert.equal(lookRefusal({ size: 'larger', corners: 'square' }), null);
  assert.equal(lookRefusal('big'), 'A look is a mapping of what it says of letters, size, density, corners.');
  assert.equal(lookRefusal({ colour: 'red' }), '`colour` is nothing a look says: it says letters, size, density, corners.');
  assert.equal(lookRefusal({ size: 'huge' }), 'A look\'s size is one of smaller, usual, larger, largest, and "huge" is none of them.');
});

test('what a look says is put in a few words, the usual ones left out', () => {
  assert.equal(lookSaid({}), '');
  assert.equal(lookSaid({ size: 'larger', density: USUAL, corners: 'square' }), 'Size: larger, Corners: square');
  assert.equal(wordOf({ size: 'larger' }, 'density'), USUAL);
});

test('a row laid out by number is its base times the size and the density, in whole pixels where its base is whole', () => {
  assert.equal(rowHeight(28, 1, 1), 28);
  assert.equal(rowHeight(28, 1.2, 0.8), 27);
  assert.equal(rowHeight(28, 1.1, 1), 31);
  assert.equal(rowHeight(28, 0, 1), 1);
  // A base the app gives that is not whole is kept to a tenth of a pixel.
  assert.equal(rowHeight(33.2, 1, 1), 33.2);
  assert.equal(rowHeight(33.2, 1.1, 1), 36.5);
});

test('a scale read from the page is its number, or 1 where it says none', () => {
  assert.equal(scaleOf(' 1.25 '), 1.25);
  assert.equal(scaleOf(''), 1);
  assert.equal(scaleOf(null), 1);
  assert.equal(scaleOf('calc(1)'), 1);
  assert.equal(scaleOf('-2'), 1);
});

test('the letters token sets the stack of letters as the font, never the name', () => {
  const letters = KIT_TOKENS.find((one) => one.id === 'letters')!;
  assert.equal(cssValueOf(letters, 'serif'), STACKS.serif);
  const vars = new Map<string, string>();
  const tokens = new Tokens(() => ({ style: { setProperty: (name, value) => void vars.set(name, value), removeProperty: (name) => void vars.delete(name) } }));
  tokens.apply(lookTokens({ letters: 'mono', size: 'larger' }));
  assert.equal(vars.get('--mg-font'), STACKS.mono);
  assert.equal(vars.get('--mg-size'), '1.1');
  tokens.apply(lookTokens({}));
  assert.equal(tokens.get('size'), 1);
  assert.equal(tokens.get('letters'), 'usual');
});

test("light is the person's word, else the system's, and every look the kit ships has a light variant", () => {
  assert.deepEqual(LIGHT_THEMES, THEMES);
  assert.equal(THEMES[0], 'system');
  assert.equal(isLight('rose-pine', 'system', true), true);
  assert.equal(isLight('rose-pine', 'system', false), false);
  assert.equal(isLight('rose-pine', 'dark', true), false);
  assert.equal(isLight('grid-iron', 'light', false), true);
  assert.equal(isLight('moon', 'light', false), true);
  assert.equal(isLight('system', 'system', true), true);
  assert.equal(hasLight('calm'), true);
  assert.equal(hasLight('an-apps-own'), false);
  assert.equal(isLight('an-apps-own', 'light', true), false);
  const page = { dataset: {} as Record<string, string | undefined> };
  applyLight(page, true);
  assert.equal(page.dataset.light, 'true');
  applyLight(page, false);
  assert.equal('light' in page.dataset, false);
});

test('the look switch offers Dark, Light and Follow the system, goes round them, and reads anything else as following', () => {
  assert.deepEqual(APPEARANCES, ['dark', 'light', 'system']);
  assert.deepEqual(APPEARANCES.map((one) => APPEARANCE_NAMES[one]), ['Dark', 'Light', 'Follow the system']);
  assert.equal(nextAppearance('dark'), 'light');
  assert.equal(nextAppearance('light'), 'system');
  assert.equal(nextAppearance('system'), 'dark');
  assert.equal(appearanceOf('light'), 'light');
  assert.equal(appearanceOf(null), 'system');
  assert.equal(appearanceOf('sepia'), 'system');
  assert.equal(appearanceOf(1), 'system');
});

test('every look the kit ships says its grounds, words and accent for its dark and its light variant', () => {
  const files: Record<string, string> = { system: 'system.css', moon: 'glow.css', neutral: 'neutral.css', calm: 'calm.css', 'grid-iron': 'mythwright.css', 'rose-pine': 'mythwright.css', 'tokyo-midnight': 'mythwright.css' };
  const wanted = ['--mg-bg', '--mg-panel-solid', '--mg-raised-solid', '--mg-line', '--mg-text', '--mg-dim', '--mg-faint', '--mg-accent', '--mg-cat-8', '--mg-tint-grey', '--mg-hover'];
  const lightness = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255);
    return (Math.max(r!, g!, b!) + Math.min(r!, g!, b!)) / 2;
  };
  for (const theme of THEMES) {
    const css = readFileSync(join(root, 'src/styles/looks', files[theme]!), 'utf8');
    const light = css.indexOf(`[data-theme='${theme}'][data-light]`);
    assert.ok(light >= 0, `${theme} has a light variant`);
    const body = css.slice(light, css.indexOf('}', light));
    for (const one of wanted) assert.match(body, new RegExp(`${one}: `), `${theme}'s light ${one}`);
    assert.match(body, /color-scheme: light/);
    const ground = body.match(/--mg-bg: (#[0-9a-f]{6});/)![1]!;
    const words = body.match(/--mg-text: (#[0-9a-f]{6});/)![1]!;
    assert.ok(lightness(ground) > 0.85 && lightness(ground) - lightness(words) > 0.45, `${theme}'s light ground ${ground} under words ${words}`);
  }
  const system = readFileSync(join(root, 'src/styles/looks/system.css'), 'utf8');
  const dark = system.slice(system.indexOf(":root[data-theme='system'] {"));
  assert.ok(lightness(dark.match(/--mg-bg: (#[0-9a-f]{6});/)![1]!) < 0.15, "the system look's dark ground");
  // Its greys have no hue: the same red, green and blue in each.
  for (const grey of ['--mg-bg', '--mg-panel-solid', '--mg-raised-solid', '--mg-text', '--mg-dim', '--mg-faint']) {
    for (const said of system.matchAll(new RegExp(`${grey}: #([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2});`, 'g'))) assert.ok(said[1] === said[2] && said[2] === said[3], `${grey} ${said[0]}`);
  }
});

test("each look carried over says every colour token for its dark and its light variant, from Mythwright's lists", () => {
  const css = readFileSync(join(root, 'src/styles/looks/mythwright.css'), 'utf8');
  const wanted = ['--mg-bg', '--mg-panel-solid', '--mg-raised-solid', '--mg-line', '--mg-text', '--mg-dim', '--mg-faint', '--mg-accent', '--mg-cat-8', '--look-glass', '--look-control'];
  for (const theme of ['grid-iron', 'rose-pine', 'tokyo-midnight']) {
    for (const light of ['', '[data-light]']) {
      const at = css.indexOf(`:root[data-theme='${theme}']${light} {`);
      assert.ok(at >= 0, `${theme}${light}`);
      const body = css.slice(at, css.indexOf('}', at));
      for (const one of wanted) assert.match(body, new RegExp(`${one}: `), `${theme}${light} ${one}`);
      assert.match(body, light ? /color-scheme: light/ : /color-scheme: dark/);
    }
  }
  // Grid iron's ground and accent, dark and light, as its client has them.
  assert.match(css, /:root\[data-theme='grid-iron'\] \{\n {2}--mg-bg: #0c0c0c;/);
  assert.match(css, /:root\[data-theme='grid-iron'\]\[data-light\] \{\n {2}--mg-bg: #f1f1f1;/);
});

test("the look switch's words and order are the app's to say, the kit's where it says none, a mistake a sentence", () => {
  assert.deepEqual(appearanceWords(), KIT_APPEARANCE_WORDS);
  const own = appearanceWords(['system', 'light', 'dark'], { system: 'Automatic' });
  assert.deepEqual(own.order.map((one) => own.names[one]), ['Automatic', 'Light', 'Dark']);
  assert.equal(nextAppearance('dark', own.order), 'system');
  assert.equal(nextAppearance('system', own.order), 'light');
  assert.throws(() => appearanceWords(['system', 'light']), /each once, in the order offered/);
  assert.throws(() => appearanceWords(['system', 'light', 'light']), /each once/);
  assert.throws(() => appearanceWords(undefined, { dusk: 'Dusk' }), /no choice "dusk"/);
  assert.throws(() => appearanceWords(undefined, { dark: '' }), /one line of words, at most 40 characters/);
});
