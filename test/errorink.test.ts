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

test('words said in a menu can be read on its ground in every look, dark and light (moonglass-434)', () => {
  const ink = /\.mg-menu-note \{[^}]*?[\s;]color: ([^;]+);/.exec(sheet('menu.css'))?.[1];
  assert.ok(ink, 'menu.css says the note’s ink');
  const failures: string[] = [];
  for (const { name, body, of } of looks) {
    const mix = /^color-mix\(in srgb, var\(--([\w-]+)\) (\d+)%, var\(--([\w-]+)\)\)$/.exec(ink);
    const one = /^var\(--([\w-]+)\)$/.exec(ink);
    const words = mix ? mixed(of(mix[1]!)!, of(mix[3]!)!, Number(mix[2]) / 100) : of(one![1]!)!;
    const panel = of('mg-panel-solid')!;
    // Moon's menu lets the page show through.
    const rgba = /--look-palette: rgba\(([^)]+)\)/.exec(body)?.[1]?.split(',').map(Number);
    const palette = rgba ? mixed(rgba, of('mg-bg')!, rgba[3]!) : of('look-palette');
    // The menu's ground is the look's own at `full`, and its panel's below.
    for (const [where, ground] of [['a menu', palette], ['a solid menu', panel]] as const) {
      assert.ok(words && ground, `${name} says the note’s ink and its menu’s ground`);
      const ratio = against(words, ground);
      if (ratio < LEAST) failures.push(`${name} on ${where} ${ratio.toFixed(2)} to 1`);
    }
  }
  assert.deepEqual(failures, []);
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
