import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KIT_PALETTE, paletteHeard, paletteHello, paletteScript, paletteSet, readPalette, saysPalette, withPalette, withPaletteScript } from '../src/core/framepalette.ts';

test('a palette line is read: each colour a name and the variables that hold it, what is not one left out', () => {
  assert.deepEqual(readPalette('background: --bg; panel: --panel --panel-solid; dim text: --dim'), [
    { name: 'background', vars: ['--bg'] },
    { name: 'panel', vars: ['--panel', '--panel-solid'] },
    { name: 'dim text', vars: ['--dim'] },
  ]);
  assert.deepEqual(readPalette('no colon; : --x; accent: red; ok: --ok; ok: --again'), [{ name: 'ok', vars: ['--ok'] }]);
  assert.equal(readPalette(KIT_PALETTE).find((one) => one.name === 'accent')?.vars[0], '--mg-accent', "the kit's palette is its own tokens");
});

test('a page is given its palette line where it says none, and the page’s side only where it says one', () => {
  const page = '<!doctype html><html><head><title>x</title></head><body><p>x</p></body></html>';
  const said = withPalette(page, 'accent: --accent');
  assert.ok(saysPalette(said) && said.includes('<meta name="palette" content="accent: --accent">\n</head>'));
  assert.equal(withPalette(said, 'x: --x'), said, 'a page that says one keeps its own');
  assert.ok(saysPalette('<meta content="a: --a" name=palette>'));
  assert.equal(withPaletteScript(page, 'host'), page, 'no palette, no script');
  assert.match(withPaletteScript(said, 'host'), /<script>\(function bridgePalette\(word\s*\)[\s\S]*\)\("host"\);<\/script><\/body>/);
  assert.ok(!paletteScript('</script><script>x').includes('</script><script>x'), 'the word cannot close the script');
});

test("the host's messages are in its word, and what a page says is held to its shape", () => {
  assert.deepEqual(paletteHello('host'), { host: 'palette' });
  assert.deepEqual(paletteSet('host', { accent: '#ff3030' }), { host: 'palette', set: { accent: '#ff3030' } });
  const heard = paletteHeard({ host: 'palette', palette: [{ name: 'accent', vars: ['--accent', 'nope'], value: '#46e3ff', alpha: 2 }, { name: 'bad', vars: ['--x'], value: 'red' }, { name: 'accent', vars: ['--y'], value: '#000000' }] }, 'host');
  assert.deepEqual(heard, [{ name: 'accent', vars: ['--accent'], value: '#46e3ff', alpha: 1 }]);
  assert.deepEqual(paletteHeard({ host: 'palette', palette: [] }, 'host'), [], 'a page may say an empty palette');
  assert.equal(paletteHeard({ other: 'palette', palette: [] }, 'host'), null, 'another word is not heard');
  assert.equal(paletteHeard({ host: 'palette' }, 'host'), null, 'a hello is no palette');
});

/** A page's world as the page's side sees it, stood in: its :root, its stylesheet's variables, its parent. */
function standIn(sheet: Record<string, string>, content: string) {
  const inline = new Map<string, [string, string]>();
  const said: unknown[] = [];
  const listeners: Record<string, (event: unknown) => void> = {};
  const rgb = (text: string) => {
    const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(text.trim());
    if (hex) return `rgb(${parseInt(hex[1]!, 16)}, ${parseInt(hex[2]!, 16)}, ${parseInt(hex[3]!, 16)})`;
    return /^rgba?\(/.test(text.trim()) ? text.trim() : '';
  };
  const style = {
    setProperty: (name: string, value: string, priority = '') => void inline.set(name, [value, priority]),
    removeProperty: (name: string) => void inline.delete(name),
    getPropertyValue: (name: string) => inline.get(name)?.[0] ?? '',
    getPropertyPriority: (name: string) => inline.get(name)?.[1] ?? '',
  };
  const root = { style, appendChild: () => {} };
  const document = {
    readyState: 'complete',
    documentElement: root,
    querySelector: (selector: string) => (selector === 'meta[name="palette"]' ? { getAttribute: () => content } : null),
    createElement: () => {
      let colour = '';
      return {
        style: {
          display: '',
          get color() {
            return colour;
          },
          set color(text: string) {
            colour = rgb(text) ? text : '';
          },
        },
        remove: () => {},
        colour: () => rgb(colour),
      };
    },
  };
  const getComputedStyle = (element: { colour?: () => string }) =>
    element === (root as unknown) ? { getPropertyValue: (name: string) => inline.get(name)?.[0] ?? sheet[name] ?? '' } : { color: element.colour!() };
  const parent = { postMessage: (message: unknown) => said.push(message) };
  const window = { parent, addEventListener: (type: string, listener: (event: unknown) => void) => (listeners[type] = listener), removeEventListener: () => {} };
  return { document, window, getComputedStyle, inline, said, hear: (data: unknown, source: unknown = parent) => listeners.message?.({ data, source }) };
}

test("the page's side, written into a page as it is, says its palette, takes colours from its parent alone, and puts its own back", () => {
  const page = standIn({ '--bg': '#0e1116', '--panel': 'rgba(28, 33, 42, 0.8)', '--accent': '#46e3ff' }, 'background: --bg; panel: --panel; accent: --accent; gone: --nothing');
  const body = paletteScript('host').replace(/^<script>/, '').replace(/<\/script>$/, '');
  // Run with nothing but its page's own document, window and styles: it names nothing of the kit.
  new Function('document', 'window', 'getComputedStyle', body)(page.document, page.window, page.getComputedStyle);
  assert.deepEqual(page.said[0], {
    host: 'palette',
    palette: [
      { name: 'background', vars: ['--bg'], value: '#0e1116', alpha: 1 },
      { name: 'panel', vars: ['--panel'], value: '#1c212a', alpha: 0.8 },
      { name: 'accent', vars: ['--accent'], value: '#46e3ff', alpha: 1 },
    ],
  }, 'said as the page loads, each as the page made it; a colour it cannot read is left out');
  page.hear({ host: 'palette', set: { accent: '#ff3030', panel: '#102030' } });
  assert.deepEqual(page.inline.get('--accent'), ['#ff3030', 'important']);
  assert.deepEqual(page.inline.get('--panel'), ['rgba(16, 32, 48, 0.8)', 'important'], 'six digits keep the variable’s own transparency');
  page.hear({ host: 'palette', set: { accent: '#000000' } }, { postMessage: () => {} });
  assert.deepEqual(page.inline.get('--accent'), ['#ff3030', 'important'], 'a message from anything but its parent is not heard');
  page.hear({ host: 'palette' });
  assert.equal((page.said[1] as { palette: { value: string }[] }).palette[2]!.value, '#46e3ff', 'a hello is answered with the page’s own colours, not those set');
  assert.deepEqual(page.inline.get('--accent'), ['#ff3030', 'important'], 'and what was set stays');
  page.hear({ host: 'palette', set: {} });
  assert.equal(page.inline.size, 0, 'a name left out goes back to the page’s own');
});

/** How long `run` takes, in ms. */
function took(run: () => unknown): number {
  const from = performance.now();
  run();
  return performance.now() - from;
}
const readers = {
  saysPalette: (page: string) => saysPalette(page),
  withPalette: (page: string) => withPalette(page, 'a: --a'),
  withPaletteScript: (page: string) => withPaletteScript(page, 'host'),
};
const unclosed = (tag: string, size: number) => tag.repeat(Math.ceil(size / tag.length));

for (const tag of ['<meta', '<meta ', '<meta name=', '<meta name="palette']) {
  test(`224 KB of ${tag} never closed is read at once`, () => {
    const page = unclosed(tag, 224 * 1024);
    for (const [name, read] of Object.entries(readers)) {
      const ms = took(() => read(page));
      assert.ok(ms < 250, `${name} took ${Math.round(ms)} ms`);
    }
    assert.ok(saysPalette(`${page}<meta name="palette" content="a: --a">`), 'a real line at its very end is found');
  });
}

test('the page ArgoFab met, 5 MB of unclosed tags, is read in under a second', () => {
  const page = `<head>${unclosed('<meta ', 4_900_000)}</head>`;
  for (const [name, read] of Object.entries(readers)) {
    const ms = took(() => read(page));
    assert.ok(ms < 1000, `${name} took ${Math.round(ms)} ms`);
  }
});

test('whether a small page says a palette, however it is written', () => {
  const pages: [string, boolean][] = [
    ['', false],
    ['<meta name=palette>', true],
    ['<meta name="palette">', true],
    ["<meta name='palette'>", true],
    ['<META NAME=PALETTE>', true],
    ['<meta name=palette', false],
    ['<meta name=palette ', true],
    ['<meta name=palette"', true],
    ['<meta name="palette', false],
    ['<meta name=palettes>', false],
    ['<metaname=palette>', false],
    ['<meta data-name=palette>', true],
    ['<meta-x name=palette>', true],
    ['<meta name = palette>', false],
    ['<meta/name=palette/>', false],
    ['<meta\nname=palette\n>', true],
    ['<meta x> name=palette>', false],
    ['<meta content=">" name=palette>', false],
    ['<!-- <meta name=palette> -->', true],
    ['<meta <meta name=palette>', true],
    ['<meta x><meta name=palette>', true],
  ];
  for (const [page, says] of pages) assert.equal(saysPalette(page), says, JSON.stringify(page));
});
