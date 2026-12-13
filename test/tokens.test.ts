import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backdropOptions, checkTokens, cssValueOf, KIT_TOKENS, tokenRefusal, Tokens, tokensCss } from '../src/core/tokens.ts';
import type { Token } from '../src/core/tokens.ts';

const byId = (id: string) => KIT_TOKENS.find((one) => one.id === id)!;

/** A root that keeps what is set on it, as the page's would. */
function standInRoot() {
  const vars = new Map<string, string>();
  return { vars, root: { style: { setProperty: (name: string, value: string) => void vars.set(name, value), removeProperty: (name: string) => void vars.delete(name) } } };
}

test('every kit token starts inside its own range, and each one that is CSS names a variable of the kit', () => {
  for (const one of KIT_TOKENS) {
    assert.ok(one.init >= one.least && one.init <= one.most, one.id);
    if (one.css) assert.match(one.css, /^--mg-/, one.id);
  }
  assert.equal(new Set(KIT_TOKENS.map((one) => one.id)).size, KIT_TOKENS.length, 'no two tokens share a name');
  assert.equal(byId('slide-ms').css, '--mg-motion-slow');
});

test('a value is refused in a sentence naming the token, what it takes and its default', () => {
  assert.equal(tokenRefusal(byId('slide-ms'), 400), null);
  assert.equal(tokenRefusal(byId('slide-ms'), '400ms'), '"slide-ms" is a number of milliseconds from 0 to 3000 (by default 560), not "400ms".');
  assert.equal(tokenRefusal(byId('content-width'), 9000), '"content-width" is a number of pixels from 320 to 2400 (by default 1080); 9000 is outside that.');
  assert.equal(tokenRefusal(byId('fit-lines'), 2.5), '"fit-lines" is a whole number of lines from 1 to 12 (by default 3), not 2.5.');
  assert.match(tokenRefusal(byId('fit-cramped'), Number.NaN) ?? '', /not NaN|not null/);
});

test('each value is checked on its own: the good ones are taken and a name there is none of is said, with the one meant', () => {
  const { taken, refused } = checkTokens(KIT_TOKENS, { 'slide-ms': 300, nav_gap: 20, 'content-width': 'wide', 'display-max': 40 });
  assert.deepEqual(taken, { 'slide-ms': 300, 'display-max': 40 });
  assert.deepEqual(refused, ['There is no token "nav_gap"; did you mean "nav-gap"?', '"content-width" is a number of pixels from 320 to 2400 (by default 1080), not "wide".']);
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
  assert.equal(Object.keys(css).length, KIT_TOKENS.filter((one) => one.css).length, 'the backdrop tokens set no variable');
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
