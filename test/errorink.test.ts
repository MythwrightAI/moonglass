import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// The red of a word that warns can be read (moonglass-233): worked out from what each look says, in every look, dark and light,
// on every ground of its own that words stand on, a menu's line lit among them. Words need 4.5 to 1.
const LEAST = 4.5;
/** How much of an ink lights a menu's line that removes, as the sheets say it. */
const LIT = 0.08;
const styles = new URL('../src/styles/', import.meta.url);
const sheet = (name: string) => readFileSync(new URL(name, styles), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const rgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const light = (of: number[]) => of.map((one) => one / 255).map((one) => (one <= 0.04045 ? one / 12.92 : ((one + 0.055) / 1.055) ** 2.4)).reduce((sum, one, at) => sum + one * [0.2126, 0.7152, 0.0722][at]!, 0);
const against = (a: number[], b: number[]) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
const mixed = (over: number[], under: number[], share: number) => under.map((one, at) => one + (over[at]! - one) * share);

const said = (body: string, name: string) => {
  const value = new RegExp(`(?:^|[\\s;])--${name}: (#[0-9a-f]{6}|var\\(--[\\w-]+\\));`).exec(body)?.[1];
  // One said by another of the look's own.
  const hex = value?.startsWith('var') ? new RegExp(`(?:^|[\\s;])${value.slice(4, -1)}: (#[0-9a-f]{6});`).exec(body)?.[1] : value;
  return hex ? rgb(hex) : null;
};
// A look that says its red and not its grounds wears the base sheet's, as the kit's own dark look does.
const base = [...sheet('moonglass.css').matchAll(/:root \{([^{}]*)\}/g)].map(([, body]) => body!).join('\n');
const looks = readdirSync(new URL('looks/', styles)).flatMap((file) =>
  [...sheet(`looks/${file}`).matchAll(/([^{}]+)\{([^{}]*--mg-error:[^{}]*)\}/g)].map(([, selector, body]) => ({ name: `${file} ${selector!.trim().replace(/\s+/g, ' ')}`, light: /data-light/.test(selector!), body: body!, of: (name: string) => said(body!, name) ?? (/data-light/.test(selector!) ? null : said(base, name)) })),
);

test('every look says a red of its own, dark and light', () => {
  assert.ok(looks.filter((one) => one.light).length >= 7 && looks.filter((one) => !one.light).length >= 7, looks.map((one) => one.name).join('; '));
});

test('in every look its red can be read on every ground of its own', () => {
  for (const { name, of } of looks) {
    const red = of('mg-error')!;
    const panel = of('mg-panel-solid')!;
    assert.ok(red && panel, `${name} says its red and its panel`);
    const grounds: [string, number[] | null][] = [['the page', of('mg-bg')], ['a panel', panel], ['the second grey', of('mg-raised-solid')], ['the third grey', of('mg-switch-off')], ['a menu', of('look-palette')]];
    // The line lit in a menu: the look's focus ink, or its accent, laid thin over the menu.
    for (const ink of ['mg-focus-ink', 'mg-accent']) if (of(ink)) grounds.push([`a menu’s line lit by ${ink}`, mixed(of(ink)!, of('look-palette') ?? panel, LIT)]);
    for (const [where, ground] of grounds) {
      if (!ground) continue;
      const ratio = against(red, ground);
      assert.ok(ratio >= LEAST, `${name}: on ${where} ${ratio.toFixed(2)} to 1`);
    }
  }
});

test('white words can be read on the red ground of a button that deletes for good, and it is red (moonglass-242)', () => {
  for (const { name, body, of } of looks) {
    const share = /--mg-error-ground: color-mix\(in srgb, var\(--mg-error\) (\d+)%, #000\);/.exec(body)?.[1];
    const ground = share ? mixed(of('mg-error')!, [0, 0, 0], Number(share) / 100) : said(body, 'mg-error-ground')!;
    assert.ok(ground, `${name} says it`);
    const ratio = against([255, 255, 255], ground);
    assert.ok(ratio >= LEAST, `${name}: ${ratio.toFixed(2)} to 1`);
    assert.ok(ground[0]! > 1.5 * Math.max(ground[1]!, ground[2]!), `${name}: ${ground.map(Math.round).join(', ')} is no red`);
  }
});

test('a folded comment’s line can be read on the page and on a panel in every look (decision 0234)', () => {
  assert.match(sheet('comments.css'), /\.mg-commented-folded \{[^}]*color: color-mix\(in srgb, var\(--mg-text\) 25%, var\(--mg-dim\)\);/);
  const failures: string[] = [];
  for (const { name, of } of looks) {
    for (const where of ['mg-bg', 'mg-panel-solid']) {
      const [text, dim, ground] = [of('mg-text'), of('mg-dim'), of(where)];
      if (!text || !dim || !ground) continue;
      const ratio = against(mixed(text, dim, 0.25), ground);
      if (ratio < LEAST) failures.push(`${name} on ${where} ${ratio.toFixed(2)} to 1`);
    }
  }
  assert.deepEqual(failures, []);
});

// The small words of a menu (moonglass-434, 436): a sentence said, a line's hint, the words and keys at its end. Each takes
// one ink the sheets say once, stronger on the line that is lit.
const inMenus = () => sheet('menu.css') + sheet('menulooks.css');
/** What the rule with exactly this selector, in either of the menu's sheets, says of a property. */
const says = (selector: string, property: string) =>
  [...inMenus().matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, of]) => of!.split(',').some((one) => one.trim() === selector))
    .map(([, , body]) => new RegExp(`(?:^|[\\s;])${property}: ([^;]+);`).exec(body!)?.[1])
    .filter(Boolean)
    .at(-1);
const SMALL = ['.mg-menu-hint', '.mg-menu-said', '.mg-menu kbd', '.mg-menu-note'];

test('a menu’s small words take one ink, and no sheet says another for them', () => {
  for (const selector of SMALL) assert.equal(says(selector, 'color'), 'var(--mg-menu-small)', selector);
  const others = [...inMenus().matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selector, body]) => /mg-menu-(hint|said|note)\b|\bkbd\b/.test(selector!) && /(?:^|[\s;])color:/.test(body!) && !body!.includes('color: var(--mg-menu-small);'));
  assert.deepEqual(others.map(([, selector]) => selector!.trim()), []);
});

test('a menu’s small words can be read in every look, dark and light, at rest and on the lit line', () => {
  const rest = says('.mg-menu', '--mg-menu-small');
  const lit = says('.mg-menu-item[data-current]', '--mg-menu-small');
  assert.ok(rest && lit, 'menu.css says the ink at rest and on the lit line');
  // The kit's line is lit with 16% of the focus ink, a look's with its own grey or 16% of the accent.
  assert.match(says('.mg-menu-item[data-current]', 'background')!, /var\(--mg-focus-ink, var\(--mg-accent\)\) 16%, transparent/);
  assert.match(says('.mg-menu[data-look] .mg-menu-item[data-current]', 'background')!, /var\(--mg-menu-current, color-mix\(in srgb, var\(--mg-accent\) 16%, transparent\)\)/);
  assert.match(sheet('looks/mythwright.css'), /--mg-menu-current: var\(--mg-switch-off\);/);
  const failures: string[] = [];
  for (const { name, body, of } of looks) {
    const ink = (value: string) => {
      const mix = /^color-mix\(in srgb, var\(--([\w-]+)\) (\d+)%, var\(--([\w-]+)\)\)$/.exec(value);
      const one = /^var\(--([\w-]+)\)$/.exec(value);
      const words = mix ? mixed(of(mix[1]!)!, of(mix[3]!)!, Number(mix[2]) / 100) : of(one![1]!)!;
      assert.ok(words, `${name} says ${value}`);
      return words;
    };
    const panel = of('mg-panel-solid')!;
    // Moon's menu lets the page show through.
    const rgba = /--look-palette: rgba\(([^)]+)\)/.exec(body)?.[1]?.split(',').map(Number);
    const palette = rgba ? mixed(rgba, of('mg-bg')!, rgba[3]!) : of('look-palette')!;
    const [file, theme] = [name.split(' ')[0]!, /data-theme='([\w-]+)'\](?!\[data-light)/.exec(name)?.[1]];
    // Grid iron says its focus ink apart from its colours.
    const apart = theme && new RegExp(`:root\\[data-theme='${theme}'\\] \\{[^}]*--mg-focus-ink: var\\(--([\\w-]+)\\);`).exec(sheet(`looks/${file}`))?.[1];
    // The menu's ground is the look's own at `full`, and its panel's below.
    for (const [where, ground] of [['a menu', palette], ['a solid menu', panel]] as const) {
      assert.ok(ground, `${name} says its menu’s ground`);
      const grounds: [string, number[], string][] = [[where, ground, rest]];
      const focus = apart ? of(apart) : of('mg-focus-ink');
      if (focus) grounds.push([`${where}, lit by the focus ink`, mixed(focus, ground, 0.16), lit]);
      grounds.push([`${where}, lit by the accent`, mixed(of('mg-accent')!, ground, 0.16), lit]);
      if (file === 'mythwright.css') grounds.push([`${where}, a look’s lit line`, of('mg-switch-off')!, lit]);
      for (const [at, under, value] of grounds) {
        const ratio = against(ink(value), under);
        if (ratio < LEAST) failures.push(`${name} on ${at} ${ratio.toFixed(2)} to 1`);
      }
    }
  }
  assert.deepEqual(failures, []);
});

test('the small words of a line that cannot be pressed, and of a quiet one, stay as faint as they were', () => {
  for (const selector of [".mg-menu-item[aria-disabled='true']", '.mg-menu-item.is-quiet']) assert.equal(says(selector, '--mg-menu-small'), 'var(--mg-faint)', selector);
  // Said after the lit line's, which each is as specific as.
  const css = sheet('menu.css');
  const lit = css.indexOf('.mg-menu-item[data-current] {');
  assert.ok(css.indexOf(".mg-menu-item[aria-disabled='true'] {") > lit && css.indexOf('.mg-menu-item.is-quiet,') > lit);
});

test('what a conversation is for can be read on the page’s ground in every look, dark and light (moonglass-437)', () => {
  const messaging = readFileSync(new URL('../src/templates/messaging/about.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const ink = /\n\.msg-about \{[^}]*?[\s;]color: ([^;]+);/.exec(messaging)?.[1];
  const mix = /^color-mix\(in srgb, var\(--([\w-]+)\) (\d+)%, var\(--([\w-]+)\)\)$/.exec(ink ?? '');
  const one = /^var\(--([\w-]+)\)$/.exec(ink ?? '');
  assert.ok(mix || one, `about.css says the line’s ink: ${ink}`);
  const failures: string[] = [];
  for (const { name, of } of looks) {
    const words = mix ? mixed(of(mix[1]!)!, of(mix[3]!)!, Number(mix[2]) / 100) : of(one![1]!)!;
    // The page's ground is the look's own where it says one.
    for (const ground of ['mg-bg', 'mg-page-ground']) {
      if (!of(ground)) continue;
      const ratio = against(words, of(ground)!);
      if (ratio < LEAST) failures.push(`${name} on ${ground} ${ratio.toFixed(2)} to 1`);
    }
  }
  assert.deepEqual(failures, []);
});

test('how often the colour in use is used can be read on its line, over the page and over a panel, in every look (moonglass-450)', () => {
  const css = sheet('swatchlist.css');
  const share = Number(/\.mg-swatchlist \.mg-option\[data-chosen\] \{[^}]*background: color-mix\(in srgb, var\(--mg-text\) (\d+)%, transparent\);/.exec(css)?.[1]);
  assert.ok(share > 0, 'swatchlist.css says the ground of the line in use');
  const ink = /\[data-chosen\] \.mg-swatchlist-uses \{[^}]*color: var\(--([\w-]+)\);/.exec(css)?.[1] ?? /\.mg-swatchlist-uses \{[^}]*color: var\(--([\w-]+)\);/.exec(css)![1]!;
  const failures: string[] = [];
  for (const { name, of } of looks) {
    for (const where of ['mg-bg', 'mg-panel-solid']) {
      const [words, text, ground] = [of(ink), of('mg-text'), of(where)];
      assert.ok(words && text && ground, `${name} says ${ink}, its words’ ink and ${where}`);
      const ratio = against(words, mixed(text, ground, share / 100));
      if (ratio < LEAST) failures.push(`${name} on ${where} ${ratio.toFixed(2)} to 1`);
    }
  }
  assert.deepEqual(failures, []);
});

test('a menu’s line that removes is lit as thin as that', () => {
  for (const file of ['menu.css', 'menulooks.css']) assert.match(sheet(file), new RegExp(`is-danger:not\\(\\[aria-disabled='true'\\]\\)\\[data-current\\] \\{[^}]* ${LIT * 100}%, transparent`), file);
});

test('no part has a red of its own beside the look’s', () => {
  for (const file of readdirSync(styles).filter((one) => one.endsWith('.css'))) {
    // A look's tokens, the app's tints and the hues of a chart are said at the root, in moonglass.css alone.
    const reds = [...sheet(file).matchAll(/([\w-]+):[^;{}]*#(?:f[0-9a-f])([4-8][0-9a-f])([5-9][0-9a-f])\b/g)].filter(([, what]) => !what!.startsWith('--'));
    assert.deepEqual(reds.map((one) => one[0]), [], file);
  }
});

test('both comparison names can be read on their lines’ tints in every look', () => {
  for (const [ink, percent] of [['mg-error', 13], ['mg-go', 14]] as const) {
    assert.ok(sheet('diff.css').includes(`color-mix(in srgb, var(--${ink}) ${percent}%, transparent)`));
    for (const { name, of } of looks) {
      for (const ground of ['mg-bg', 'mg-panel-solid', 'mg-raised-solid']) {
        const ratio = against(of('mg-text')!, mixed(of(ink)!, of(ground)!, percent / 100));
        assert.ok(ratio >= LEAST, `${name}: ${ink} on ${ground} ${ratio.toFixed(2)} to 1`);
      }
    }
  }
});

test('green words can be read on plain grounds, added lines and good badges in every look', () => {
  const line = Number(/\[data-kind='added'\]\s*\{[^}]*var\(--mg-go\) (\d+)%, transparent/.exec(sheet('diff.css'))?.[1]);
  const badge = Number(/\.mg-badge\[data-tone='good'\]\s*\{[^}]*var\(--mg-good, var\(--mg-go\)\) (\d+)%, transparent/.exec(sheet('panel.css'))?.[1]);
  assert.equal(line, 14);
  assert.equal(badge, 10);
  const failures: string[] = [];
  for (const { name, body, of } of looks) {
    const green = of('mg-go')!;
    assert.ok(green, name);
    if (body.includes('--mg-good:')) assert.deepEqual(of('mg-good'), green, name);
    const page = of('mg-bg')!;
    const panel = of('mg-panel-solid')!;
    const raised = of('mg-raised-solid')!;
    // Moon's menu lets the page show through.
    const rgba = /--look-palette: rgba\(([^)]+)\)/.exec(body)?.[1]?.split(',').map(Number);
    const menu = rgba ? mixed(rgba, page, rgba[3]!) : of('look-palette')!;
    const grounds = {
      page, panel, raised, third: of('mg-switch-off') ?? raised, menu,
      added: mixed(green, page, line / 100),
      pageBadge: mixed(green, page, badge / 100),
      panelBadge: mixed(green, panel, badge / 100),
    };
    for (const [where, ground] of Object.entries(grounds)) {
      const ratio = against(green, ground);
      if (ratio < LEAST) failures.push(`${name} on ${where} ${ratio.toFixed(4)} to 1`);
    }
  }
  assert.deepEqual(failures, []);
});
