import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

// A line nobody sees, said to a screen reader, never gives anything something to scroll to (moonglass-421): taken out of
// the flow and clipped away, it is cut to its own pixel, and either put at the corner of whatever is positioned or held
// by an element of its part that is positioned. `test/hiddenlines.mjs` sees it in a browser.

/** The lines held by their part and not put at a corner: each sheet's selector, or a file of `src/preact`, with its holders. */
const HOLDERS: Record<string, readonly string[]> = {
  '.mg-card-label': ['.mg-card'],
  '.mg-cellgrid-said': ['.mg-cellgrid'],
  '.mg-code-marks': ['.mg-code'],
  '.mg-code-ruler, .mg-code-status': ['.mg-code[data-language]'],
  '.mg-curve-said': ['.mg-curve'],
  ".mg-figures[data-rows='list'] thead": ['.mg-figures-scroll'],
  '.mg-framecanvas-end, .mg-framecanvas-said .is-quiet': ['.mg-framecanvas', '.mg-framecanvas-said'],
  '.mg-list-voice': ['.mg-list-stands', '.mg-diff'],
  '.mg-placemap-said': ['.mg-placemap'],
  '.mg-prose-said': ['.mg-prose-code-head'],
  '.mg-table[data-cards] .mg-table-head': ['.mg-table'],
  '.mg-timeline-said': ['.mg-timeline'],
  '.mg-tour-voice': ['.mg-tour'],
  '.mg-turn-live': ['.mg-turn'],
  'graph.tsx': ['.mg-graph-status'],
};

const src = new URL('../src/', import.meta.url);
const files = (folder: string, end: string) =>
  (readdirSync(new URL(folder, src), { recursive: true }) as string[]).filter((name) => name.endsWith(end)).map((name) => ({ name, text: readFileSync(new URL(folder + name, src), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '') }));
const rules = files('styles/', '.css').flatMap(({ text }) =>
  [...text.matchAll(/([^{};]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector!.trim().replace(/\s+/g, ' '), body: body! })),
);
const says = (body: string, property: string) => new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]+?)\\s*(?=;|$)`).exec(body.trim())?.[1];
const positioned = (selector: string) => rules.some((one) => one.selector.split(', ').includes(selector) && /^(relative|absolute|fixed|sticky)$/.test(says(one.body, 'position') ?? ''));

interface Hidden {
  name: string;
  cut: boolean;
  cornered: boolean;
}
const sheets: Hidden[] = rules
  .filter(({ selector, body }) => !/::?(before|after)\b/.test(selector) && says(body, 'position') === 'absolute' && says(body, 'clip-path') === 'inset(50%)')
  .map(({ selector, body }) => ({ name: selector, cut: says(body, 'overflow') === 'hidden', cornered: says(body, 'top') !== undefined && says(body, 'left') !== undefined }));
const written: Hidden[] = files('preact/', '.tsx').flatMap(({ name, text }) =>
  [...text.matchAll(/\{[^{}]*clipPath:\s*['"]inset\(50%\)['"][^{}]*\}/g)]
    .filter(([style]) => /position:\s*['"]absolute['"]/.test(style))
    .map(([style]) => ({ name, cut: /overflow:\s*['"]hidden['"]/.test(style), cornered: /\btop:/.test(style) && /\bleft:/.test(style) })),
);
const hidden = [...sheets, ...written];

test('the hidden lines of the sheets and of the styles written in the code are all found', () => {
  assert.ok(sheets.length >= 15, `${sheets.length} in the sheets`);
  assert.ok(written.length >= 2, `${written.length} in the code`);
});

test('every hidden line is cut to its own pixel', () => {
  assert.deepEqual(hidden.filter((one) => !one.cut).map((one) => `${one.name}: give it overflow: hidden, or its words count for scrolling`), []);
});

test('every hidden line stands at a corner or is held by its part', () => {
  assert.deepEqual(
    hidden
      .filter((one) => !one.cornered && !HOLDERS[one.name]?.every(positioned))
      .map((one) => `${one.name}: give it top: 0 and left: 0, or name in HOLDERS an element round it that is position: relative, or a long page gets a second scroll bar`),
    [],
  );
});

test('every holder named is that of a hidden line that needs one', () => {
  assert.deepEqual(Object.keys(HOLDERS).filter((name) => !hidden.some((one) => one.name === name && !one.cornered)), []);
});
