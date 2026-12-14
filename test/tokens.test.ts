import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backdropOptions, checkTokens, cssValueOf, definedRefusal, KIT_TOKENS, tokenRefusal, Tokens, tokensCss } from '../src/core/tokens.ts';
import type { Token } from '../src/core/tokens.ts';

const byId = (id: string) => KIT_TOKENS.find((one) => one.id === id)!;

/** A root that keeps what is set on it, as the page's would. */
function standInRoot() {
  const vars = new Map<string, string>();
  return { vars, root: { style: { setProperty: (name: string, value: string) => void vars.set(name, value), removeProperty: (name: string) => void vars.delete(name) } } };
}

test('every kit token starts inside its own range, and each one that is CSS names a variable of the kit', () => {
  for (const one of KIT_TOKENS) {
    assert.equal(definedRefusal(one), null, one.id);
    const css = 'css' in one ? one.css : undefined;
    if (css) assert.match(css, /^--mg-/, one.id);
  }
  assert.equal(new Set(KIT_TOKENS.map((one) => one.id)).size, KIT_TOKENS.length, 'no two tokens share a name');
  assert.equal((byId('slide-ms') as { css?: string }).css, '--mg-motion-slow');
});

test('a value is refused in a sentence naming the token, what it takes and its default', () => {
  assert.equal(tokenRefusal(byId('slide-ms'), 400), null);
  assert.equal(tokenRefusal(byId('slide-ms'), '400ms'), '"slide-ms" is a number of milliseconds from 0 to 3000 (by default 560), not "400ms".');
  assert.equal(tokenRefusal(byId('content-width'), 9000), '"content-width" is a number of pixels from 320 to 2400 or a length written in CSS (by default 1080); 9000 is outside that.');
  assert.equal(tokenRefusal(byId('fit-lines'), 2.5), '"fit-lines" is a whole number of lines from 1 to 12 (by default 3), not 2.5.');
  assert.match(tokenRefusal(byId('fit-cramped'), Number.NaN) ?? '', /not NaN|not null/);
});

test('each value is checked on its own: the good ones are taken and a name there is none of is said, with the one meant', () => {
  const { taken, refused } = checkTokens(KIT_TOKENS, { 'slide-ms': 300, nav_gap: 20, 'content-width': 'wide', 'display-max': 40 });
  assert.deepEqual(taken, { 'slide-ms': 300, 'display-max': 40 });
  assert.deepEqual(refused, ['There is no token "nav_gap"; did you mean "nav-gap"?', '"content-width" is a number of pixels from 320 to 2400 or a length written in CSS (by default 1080), not "wide".']);
  assert.match(checkTokens(KIT_TOKENS, { colour: 1 }).refused[0]!, /^There is no token "colour": the tokens are slide-ms, /);
});

test('a value is said as its variable takes it, every variable from the values or the defaults', () => {
  assert.equal(cssValueOf(byId('slide-ms'), 400), '400ms');
  assert.equal(cssValueOf(byId('nav-gap'), 20), '20px');
  assert.equal(cssValueOf(byId('stage-first-share'), 16), '16cqh');
  assert.equal(cssValueOf(byId('fit-cramped'), 0.8), '0.8');
  const css = tokensCss(KIT_TOKENS, { 'content-width': 900 });
  assert.equal(css['--mg-content-width'], '900px');
  assert.equal(css['--mg-motion-slow'], '560ms');
  assert.equal(Object.keys(css).length, KIT_TOKENS.filter((one) => 'css' in one && one.css).length, 'the backdrop tokens set no variable');
});

test('applied, a value is on the root at once and every listener told; a refused one keeps the last good value', () => {
  const { vars, root } = standInRoot();
  const tokens = new Tokens(() => root);
  const heard: string[][] = [];
  tokens.listen((changed) => heard.push([...changed]));
  const first = tokens.apply({ 'slide-ms': 300, 'content-width': 900 });
  assert.deepEqual(first.changed, ['slide-ms', 'content-width']);
  assert.equal(vars.get('--mg-motion-slow'), '300ms');
  assert.equal(vars.get('--mg-content-width'), '900px');
  const second = tokens.apply({ 'slide-ms': -5, 'nav-gap': 30 });
  assert.equal(second.refused.length, 1);
  assert.equal(tokens.get('slide-ms'), 300, 'the last good value is kept');
  assert.equal(vars.get('--mg-stage-nav-gap'), '30px');
  assert.deepEqual(heard, [['slide-ms', 'content-width'], ['nav-gap']]);
  assert.deepEqual(tokens.apply({ 'nav-gap': 30 }).changed, [], 'the same value again changes nothing');
  assert.equal(heard.length, 2);
});

test('applied whole (a file read again), a token it does not name goes back to its default, and a refused one stays', () => {
  const { vars, root } = standInRoot();
  const tokens = new Tokens(() => root);
  tokens.apply({ 'slide-ms': 300, 'content-width': 900, 'nav-gap': 30 });
  const again = tokens.apply({ 'slide-ms': 400, 'nav-gap': 'far' }, { whole: true });
  assert.deepEqual(tokens.set(), { 'slide-ms': 400, 'nav-gap': 30 });
  assert.ok(again.changed.includes('content-width'));
  assert.equal(vars.has('--mg-content-width'), false, 'a token back to its default leaves the style sheet its own');
  assert.equal(tokens.get('content-width'), 1080);
  tokens.reset();
  assert.deepEqual(tokens.set(), {});
  assert.equal(vars.size, 0);
});

test('an app defines tokens of its own beside the kit’s, and taking one away takes its variable off', () => {
  const { vars, root } = standInRoot();
  const tokens = new Tokens(() => root);
  const own: Token = { id: 'rail-width', kind: 'px', says: 'The rail', init: 48, least: 32, most: 96, css: '--app-rail' };
  const away = tokens.define(own);
  assert.equal(tokens.get('rail-width'), 48);
  tokens.apply({ 'rail-width': 60 });
  assert.equal(vars.get('--app-rail'), '60px');
  away();
  assert.equal(vars.has('--app-rail'), false);
  assert.throws(() => tokens.get('rail-width'), /There is no token "rail-width"/);
  assert.throws(() => tokens.define({ ...own, init: 10 }), /starts at 10, outside its own 32 to 96/);
});

test('the backdrop tokens set are laid over a scene’s options, and one never set leaves the scene’s own', () => {
  assert.deepEqual(backdropOptions({ density: 0.6, hue: 40 }, {}, true), { density: 0.6, hue: 40 });
  assert.deepEqual(backdropOptions({ density: 0.6, hue: 40 }, { 'backdrop-density': 2, 'backdrop-pops': 0.1 }, true), { density: 2, hue: 40, pops: 0.1 });
  assert.deepEqual(backdropOptions({ palette: 'autumn' }, { 'backdrop-speed': 1.5, 'backdrop-pops': 0.1 }, false), { palette: 'autumn', speed: 1.5 });
});

// Words beside the numbers (decision 0057): a line of text, a list of lines and a choice, as ArgoFab's look.toml has.
const frontLine: Token = { id: 'front-line', kind: 'text', says: "The front screen's line", init: 'Describe your next workspace', most: 60 };
const examples: Token = { id: 'front-examples', kind: 'list', says: 'What the field types out in turn', init: ['A video editor…', 'A trading terminal…'], least: 1, most: 4, longest: 40 };
const backdrop: Token = { id: 'backdrop', kind: 'choice', says: 'What is drawn behind', init: 'bubbles', choices: ['bubbles', 'flowers', 'none'], css: '--app-backdrop' };

test('a text token takes one line of words of its length, and refuses a break, an empty one, a long one or a number', () => {
  assert.equal(tokenRefusal(frontLine, 'What shall we make?'), null);
  assert.equal(tokenRefusal(frontLine, 'Two\nlines'), '"front-line" is a line of text of at most 60 characters (by default "Describe your next workspace"); a line has no line breaks.');
  assert.equal(tokenRefusal(frontLine, '   '), '"front-line" is a line of text of at most 60 characters (by default "Describe your next workspace"), and is never empty.');
  assert.match(tokenRefusal(frontLine, 'x'.repeat(61)) ?? '', /; this has 61\.$/);
  assert.match(tokenRefusal(frontLine, 7) ?? '', /, not 7\.$/);
  assert.equal(tokenRefusal({ ...frontLine, lines: true }, 'Two\nlines'), null, 'one that may run over lines takes a break');
  assert.equal(tokenRefusal({ ...frontLine, blank: true }, ''), null, 'one that may be empty takes nothing');
  assert.equal(tokenRefusal(frontLine, 'é'.repeat(60)), null, 'characters are counted as a person counts them');
});

test('a list token takes lines of text, as many as it allows, and says which line it refuses', () => {
  assert.equal(tokenRefusal(examples, ['One', 'Two', 'Three']), null);
  assert.equal(tokenRefusal(examples, []), '"front-examples" is a list of 1 to 4 lines of text, each at most 40 characters (by default 2 lines); this has 0.');
  assert.match(tokenRefusal(examples, ['a', 'b', 'c', 'd', 'e']) ?? '', /; this has 5\.$/);
  assert.match(tokenRefusal(examples, ['One', 2]) ?? '', /; the 2nd is 2, not text\.$/);
  assert.match(tokenRefusal(examples, ['One', 'Two', 'x\ny']) ?? '', /; the 3rd has a line break\.$/);
  assert.match(tokenRefusal(examples, [' ']) ?? '', /; the 1st is empty\.$/);
  assert.match(tokenRefusal(examples, ['y'.repeat(41)]) ?? '', /; the 1st has 41\.$/);
  assert.match(tokenRefusal(examples, 'One') ?? '', /, not "One"\.$/);
});

test('a choice token takes one of its names exactly, and points to the one written another way', () => {
  assert.equal(tokenRefusal(backdrop, 'flowers'), null);
  assert.equal(tokenRefusal(backdrop, 'petals'), '"backdrop" is one of "bubbles", "flowers" or "none" (by default "bubbles"), not "petals".');
  assert.equal(tokenRefusal(backdrop, 'Flowers '), '"backdrop" is one of "bubbles", "flowers" or "none" (by default "bubbles"), not "Flowers "; did you mean "flowers"?');
  assert.match(tokenRefusal(backdrop, 1) ?? '', /, not 1\.$/);
});

test('words go through the same apply as numbers: taken at once, a refused one keeping its last good value, a list kept whole', () => {
  const { vars, root } = standInRoot();
  const tokens = new Tokens(() => root);
  for (const one of [frontLine, examples, backdrop]) tokens.define(one);
  const heard: string[][] = [];
  tokens.listen((changed) => heard.push([...changed]));
  const given = ['A map editor…', 'A lab notebook…'];
  const first = tokens.apply({ 'front-line': 'What shall we make?', 'front-examples': given, backdrop: 'flowers', 'slide-ms': 300 });
  assert.deepEqual(first.refused, []);
  assert.deepEqual(first.changed, ['front-line', 'front-examples', 'backdrop', 'slide-ms']);
  given.push('changed after');
  assert.deepEqual(tokens.lines('front-examples'), ['A map editor…', 'A lab notebook…'], 'a list is copied as it is taken');
  assert.ok(Object.isFrozen(tokens.lines('front-examples')));
  assert.equal(vars.get('--app-backdrop'), 'flowers');
  const second = tokens.apply({ 'front-examples': ['A map editor…', 'A lab notebook…'], backdrop: 'petals', 'front-line': '' });
  assert.deepEqual(second.changed, [], 'the same list again changes nothing');
  assert.equal(second.refused.length, 2);
  assert.equal(tokens.choice('backdrop'), 'flowers', 'the last good choice is kept');
  assert.equal(tokens.text('front-line'), 'What shall we make?', 'the last good line is kept');
  const whole = tokens.apply({ backdrop: 'none' }, { whole: true });
  assert.deepEqual(whole.changed.sort(), ['backdrop', 'front-examples', 'front-line', 'slide-ms']);
  assert.equal(tokens.text('front-line'), 'Describe your next workspace');
  assert.deepEqual(tokens.lines('front-examples'), ['A video editor…', 'A trading terminal…']);
  assert.equal(tokens.number('slide-ms'), 560);
  assert.equal(heard.length, 2);
});

test('a token read as another kind is said as the app’s mistake, and a text token’s variable is a CSS string', () => {
  const tokens = new Tokens(() => null);
  tokens.define(frontLine);
  tokens.define(backdrop);
  assert.throws(() => tokens.number('front-line'), /The token "front-line" is text, not a number\./);
  assert.throws(() => tokens.text('slide-ms'), /The token "slide-ms" is a number, not text\./);
  assert.throws(() => tokens.lines('backdrop'), /The token "backdrop" is a choice, not a list\./);
  assert.equal(cssValueOf({ ...frontLine, css: '--app-line' }, 'Say "hi"\\now'), '"Say \\"hi\\"\\\\now"');
  assert.equal(cssValueOf({ ...frontLine, lines: true, css: '--app-line' }, 'a\nb'), '"a\\A b"');
  assert.equal(cssValueOf(backdrop, 'none'), 'none');
});

test('an app’s token of words must start at a value it takes, and a choice must name each choice once', () => {
  const tokens = new Tokens(() => null);
  assert.throws(() => tokens.define({ ...backdrop, init: 'petals' }), /starts at "petals", which is not one of its choices \("bubbles", "flowers" or "none"\)/);
  assert.throws(() => tokens.define({ ...backdrop, choices: ['bubbles', 'bubbles'] }), /names a choice twice/);
  assert.throws(() => tokens.define({ ...backdrop, choices: [] }), /has no choices/);
  assert.throws(() => tokens.define({ ...frontLine, init: '' }), /starts at a value it does not take: "front-line" is a line of text/);
  assert.throws(() => tokens.define({ ...examples, init: [] }), /starts at a value it does not take/);
});

test("prose's and the outline's type are tokens, at Mythwright's numbers: a message 13 px on 1.45, its 18.85 px line", () => {
  const value = (id: string) => (KIT_TOKENS.find((one) => one.id === id) as { init: number }).init;
  assert.equal(value('prose-size'), 14);
  assert.equal(value('prose-line'), 1.6);
  assert.equal(Math.round(value('message-size') * value('message-line') * 100) / 100, 18.85);
  assert.equal(value('outline-line'), 1.45);
  assert.equal(cssValueOf(byId('prose-size'), 15), '15px');
});

test("the look's line height is the font's own until said, 0 standing for it as CSS's word, and a button's height is a token", () => {
  const line = byId('line');
  assert.equal((line as { init: number }).init, 0);
  assert.equal(cssValueOf(line, 0), 'normal');
  assert.equal(cssValueOf(line, 1.45), '1.45');
  assert.equal(cssValueOf(byId('button-height'), 28), '28px');
  assert.equal((byId('button-height') as { init: number }).init, 34);
  assert.equal(tokenRefusal(line, 4), '"line" is a number from 0 to 3 (by default 0); 4 is outside that.');
  // Unsaid, neither is put on the root, so the stylesheet's own fallbacks (`normal`, 34 px) stand.
  const put: Record<string, string> = {};
  const tokens = new Tokens(() => ({ style: { setProperty: (name: string, value: string) => void (put[name] = value), removeProperty: (name: string) => void delete put[name] } }));
  tokens.apply({ line: 1.45, 'button-height': 28 });
  assert.deepEqual(put, { '--mg-line-height': '1.45', '--mg-button-height': '28px' });
  tokens.apply({ line: 0 });
  assert.equal(put['--mg-line-height'], 'normal');
  tokens.reset();
  assert.deepEqual(put, {});
});

test("a code block's line and a table cell's are tokens: 1.55 and the prose's own until said, Mythwright's 1.5 and 1.4 when said", () => {
  assert.equal((byId('prose-code-line') as { init: number }).init, 1.55);
  assert.equal(cssValueOf(byId('prose-code-line'), 1.5), '1.5');
  const cell = byId('prose-table-line');
  assert.equal((cell as { init: number }).init, 0);
  // 0 leaves the variable with no value, so the cell's line height is the prose's own, inherited.
  assert.equal(cssValueOf(cell, 0), 'initial');
  assert.equal(cssValueOf(cell, 1.4), '1.4');
});

test("no kit token's variable is one the stylesheets keep for a colour (a line's colour is --mg-line)", async () => {
  const { readdir, readFile } = await import('node:fs/promises');
  const sheets = ['src/styles', 'src/styles/looks'];
  const declared: string[] = [];
  for (const dir of sheets) for (const name of await readdir(dir)) if (name.endsWith('.css')) declared.push(...(await readFile(`${dir}/${name}`, 'utf8')).match(/--mg-[\w-]+:\s*[^;]+/g) ?? []);
  for (const one of KIT_TOKENS) {
    const css = 'css' in one ? one.css : undefined;
    if (!css) continue;
    for (const said of declared.filter((line) => line.startsWith(`${css}:`))) assert.doesNotMatch(said, /:\s*(#|rgba?\(|hsla?\(|color-mix)/, `${one.id} sets ${css}, which a stylesheet keeps as a colour`);
  }
});

test('a size that takes lengths takes one written in CSS, checked piece by piece', () => {
  const margin = KIT_TOKENS.find((one) => one.id === 'page-margin')!;
  assert.equal(tokenRefusal(margin, 'clamp(18px, 3vw, 40px)'), null);
  assert.equal(tokenRefusal(margin, 'min(4rem, 10%) + 2px'), null);
  assert.equal(tokenRefusal(margin, 'calc(100cqw / 12 - 1.5em)'), null);
  assert.equal(tokenRefusal(margin, 24), null);
  assert.equal(cssValueOf(margin, ' clamp(18px, 3vw, 40px) '), 'clamp(18px, 3vw, 40px)');
  assert.equal(cssValueOf(margin, 24), '24px');
  assert.equal(tokenRefusal(margin, 'var(--x, 1px)'), '"page-margin" is a number of pixels from 0 to 400 or a length written in CSS (by default 0): A length takes only numbers with their units, clamp, min, max and calc, and + - * /; "var(--x, 1px" is not one of them.');
  assert.match(tokenRefusal(margin, '10px; color: red')!, /"; color: red" is not one of them/);
  assert.match(tokenRefusal(margin, 'url(x)')!, /, not "url\(x\)"\.$/);
  assert.ok(tokenRefusal(margin, 'url(1.png)')!.endsWith('"url(1.png)" is not one of them.'));
  assert.match(tokenRefusal(margin, 'clamp(1px, 2px')!, /leaves a bracket open/);
  assert.match(tokenRefusal(margin, '1px)')!, /closes a bracket it never opened/);
  assert.match(tokenRefusal(margin, '12')!, /says its unit/);
  assert.match(tokenRefusal(margin, `${'1px+'.repeat(40)}1px`)!, /at most 120 characters/);
  assert.match(tokenRefusal(margin, '3pxx')!, /"3pxx" is not one of them/);
});

test('a size that takes no lengths refuses one written in CSS', () => {
  const rail = KIT_TOKENS.find((one) => one.id === 'rail-width')!;
  assert.match(tokenRefusal(rail, '3vw')!, /is a number of pixels from \d+ to \d+ \(by default \d+\), not "3vw"\./);
});
