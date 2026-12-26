import { test } from 'node:test';
import assert from 'node:assert/strict';
import { highlight, knowsLanguage, linesOf } from '../src/core/highlight.ts';
import type { Block, Inline } from '../src/core/markdown.ts';
import { contentsOf, marked, parseInline, parseMarkdown, plainOf, safeHref, slugOf } from '../src/core/markdown.ts';

const text = (said: string): Inline => ({ kind: 'text', text: said });
const one = (source: string): Block => parseMarkdown(source).blocks[0]!;

test('headings by # and by a line under them, each with an anchor of its words, a second of a name numbered', () => {
  const doc = parseMarkdown('# The line\n\n## Stations ##\n\nThe line\n===\n\nTwo\n---');
  assert.deepEqual(
    doc.blocks.map((block) => (block.kind === 'heading' ? [block.level, block.id, plainOf(block.children)] : block.kind)),
    [
      [1, 'the-line', 'The line'],
      [2, 'stations', 'Stations'],
      [1, 'the-line-2', 'The line'],
      [2, 'two', 'Two'],
    ],
  );
  assert.equal(slugOf('Café & crème!', new Map()), 'café-crème');
});

test('a paragraph runs over lines as one, and two spaces or a backslash at a line end break it', () => {
  assert.deepEqual(one('one\ntwo'), { kind: 'paragraph', children: [text('one two')] });
  assert.deepEqual(one('one  \ntwo\\\nthree'), { kind: 'paragraph', children: [text('one'), { kind: 'break' }, text('two'), { kind: 'break' }, text('three')] });
});

test('emphasis, strong, struck and code spans, nested, with underscores inside words left as they are', () => {
  assert.deepEqual(parseInline('**bold *and em*** and ~~gone~~'), [
    { kind: 'strong', children: [text('bold '), { kind: 'em', children: [text('and em')] }] },
    text(' and '),
    { kind: 'del', children: [text('gone')] },
  ]);
  assert.deepEqual(parseInline('snake_case_name and _em_'), [text('snake_case_name and '), { kind: 'em', children: [text('em')] }]);
  assert.deepEqual(parseInline('`a *b*` and `` c`d ``'), [{ kind: 'code', text: 'a *b*' }, text(' and '), { kind: 'code', text: 'c`d' }]);
  assert.deepEqual(parseInline('\\*not em\\* and 2 * 3 * 4'), [text('*not em* and 2 * 3 * 4')]);
  assert.deepEqual(parseInline('***both***'), [{ kind: 'strong', children: [{ kind: 'em', children: [text('both')] }] }]);
  assert.deepEqual(parseInline('*a **b** c*'), [{ kind: 'em', children: [text('a '), { kind: 'strong', children: [text('b')] }, text(' c')] }]);
});

test('links inline, by reference and written bare; an image is its address and words only', () => {
  const doc = parseMarkdown('See [the kit](https://example.org/kit "Kit") and [docs][d], [Docs] too, <mail@example.org> and https://example.org/a.\n\n![A car](car.png)\n\n[d]: /docs\n[docs]: <./docs> \'Docs\'');
  const [para, image] = doc.blocks as [Extract<Block, { kind: 'paragraph' }>, Extract<Block, { kind: 'paragraph' }>];
  const links = para.children.filter((node) => node.kind === 'link');
  assert.deepEqual(
    links.map((node) => (node.kind === 'link' ? [node.href, node.title ?? null, plainOf(node.children)] : null)),
    [
      ['https://example.org/kit', 'Kit', 'the kit'],
      ['/docs', null, 'docs'],
      ['./docs', 'Docs', 'Docs'],
      ['mailto:mail@example.org', null, 'mail@example.org'],
      ['https://example.org/a', null, 'https://example.org/a'],
    ],
  );
  assert.deepEqual(image.children, [{ kind: 'image', src: 'car.png', alt: 'A car' }]);
  assert.equal(doc.blocks.length, 2, 'the definitions draw nothing');
});

test('a link to an address that would run keeps only its words, however its scheme is hidden', () => {
  assert.deepEqual(parseInline('[click](javascript:alert(1))'), [text('click')]);
  assert.ok(!parseInline('[x](JaVa\tScRiPt:alert(1))').some((node) => node.kind === 'link'));
  assert.deepEqual(parseInline('[x](JaVa%0aScRiPt:alert(1))'), [text('x')]);
  for (const bad of ['javascript:x', ' data:text/html,x', 'vbscript:x', 'file:///etc/passwd', 'java\u0000script:x']) assert.equal(safeHref(bad), null, bad);
  for (const good of ['https://a.b', 'http://a.b', 'mailto:a@b.c', '/a', './a', 'a/b.md', '#here', '?q=1']) assert.equal(safeHref(good), good, good);
});

test('HTML written in the text is kept as text, never markup', () => {
  assert.deepEqual(one('<script>alert(1)</script>\n<b>x</b>'), { kind: 'html', text: '<script>alert(1)</script>\n<b>x</b>' });
  assert.deepEqual(parseInline('a <img src=x onerror=alert(1)> b'), [text('a <img src=x onerror=alert(1)> b')]);
});

test('lists: bullets and numbers, nested by indent, tight or loose, an ordered one from its first number', () => {
  const list = one('3. one\n4. two\n   - inner\n   - more\n5. three') as Extract<Block, { kind: 'list' }>;
  assert.equal(list.ordered, true);
  assert.equal(list.start, 3);
  assert.equal(list.tight, true);
  assert.equal(list.items.length, 3);
  const inner = list.items[1]!.children[1] as Extract<Block, { kind: 'list' }>;
  assert.equal(inner.kind, 'list');
  assert.deepEqual(inner.items.map((item) => plainOf((item.children[0] as Extract<Block, { kind: 'paragraph' }>).children)), ['inner', 'more']);
  const loose = one('- a\n\n- b') as Extract<Block, { kind: 'list' }>;
  assert.equal(loose.tight, false);
  const lazy = one('- a line\ngoing on') as Extract<Block, { kind: 'list' }>;
  assert.equal(plainOf((lazy.items[0]!.children[0] as Extract<Block, { kind: 'paragraph' }>).children), 'a line going on');
  assert.equal(parseMarkdown('- a\n* b').blocks.length, 2, 'another bullet begins another list');
});

test('task items say whether they are done', () => {
  const list = one('- [ ] to do\n- [x] done\n- [X] done too\n- plain') as Extract<Block, { kind: 'list' }>;
  assert.deepEqual(list.items.map((item) => item.task), [false, true, true, null]);
  assert.equal(plainOf((list.items[0]!.children[0] as Extract<Block, { kind: 'paragraph' }>).children), 'to do');
});

test('quotes hold blocks, nested, and a lazy line goes on the quote', () => {
  const quote = one('> # Said\n> one\ntwo\n>> deeper') as Extract<Block, { kind: 'quote' }>;
  assert.equal(quote.children[0]!.kind, 'heading');
  assert.equal(plainOf((quote.children[1] as Extract<Block, { kind: 'paragraph' }>).children), 'one two');
  assert.equal(quote.children[2]!.kind, 'quote');
});

test('code fenced with its language, or indented; nothing inside is read', () => {
  assert.deepEqual(one('```TS\nconst a = `*x*`;\n\n# not a heading\n```'), { kind: 'code', lang: 'ts', text: 'const a = `*x*`;\n\n# not a heading' });
  assert.deepEqual(one('~~~~\n```\n~~~~'), { kind: 'code', lang: '', text: '```' });
  assert.deepEqual(one('    indented\n      more\n\n    after'), { kind: 'code', lang: '', text: 'indented\n  more\n\nafter' });
  assert.deepEqual(one('```\nnever closed'), { kind: 'code', lang: '', text: 'never closed' });
});

test('a rule, and a table with its columns aligned, a pipe escaped in a cell and short rows filled', () => {
  assert.deepEqual(one('***'), { kind: 'rule' });
  const table = one('| Part | Qty | Note |\n|:---|---:|:---:|\n| Bonnet | 4 | a \\| b |\n| Wing |') as Extract<Block, { kind: 'table' }>;
  assert.deepEqual(table.align, ['left', 'right', 'center']);
  assert.deepEqual(table.head.map(plainOf), ['Part', 'Qty', 'Note']);
  assert.deepEqual(table.rows.map((row) => row.map(plainOf)), [['Bonnet', '4', 'a | b'], ['Wing', '', '']]);
  assert.equal(one('a | b\nnot a delimiter').kind, 'paragraph');
});

test('footnotes are numbered by their first reference, their notes kept apart, one never referred to left out', () => {
  const doc = parseMarkdown('Second[^b] then first[^a] and again[^b]. Missing[^none].\n\n[^a]: The a note.\n[^b]: The b note,\n    going on.\n[^unused]: Never.');
  assert.deepEqual(doc.footnotes.map((note) => [note.label, note.number]), [['b', 1], ['a', 2]]);
  assert.equal(plainOf((doc.footnotes[0]!.children[0] as Extract<Block, { kind: 'paragraph' }>).children), 'The b note, going on.');
  const said = (doc.blocks[0] as Extract<Block, { kind: 'paragraph' }>).children;
  assert.equal(said.filter((node) => node.kind === 'footref').length, 3);
  assert.ok(said.some((node) => node.kind === 'text' && node.text.includes('[^none]')), 'a reference to no note is its words');
});

test('the highlighter marks comments, strings, numbers, keywords and types, and leaves a language it does not know plain', () => {
  const tokens = highlight('const n = 42; // the answer\nlet s: String = "a\\"b";', 'ts');
  const kinds = (kind: string) => tokens.filter((token) => token.kind === kind).map((token) => token.text);
  assert.deepEqual(kinds('keyword'), ['const', 'let']);
  assert.deepEqual(kinds('number'), ['42']);
  assert.deepEqual(kinds('comment'), ['// the answer']);
  assert.deepEqual(kinds('string'), ['"a\\"b"']);
  assert.deepEqual(kinds('type'), ['String']);
  assert.equal(tokens.map((token) => token.text).join(''), 'const n = 42; // the answer\nlet s: String = "a\\"b";', 'nothing is lost');
  assert.deepEqual(highlight('a <b> c', 'klingon'), [{ kind: 'plain', text: 'a <b> c' }]);
  assert.equal(knowsLanguage('Python'), true);
  assert.deepEqual(highlight('# hi\nx = None', 'py').map((token) => token.kind), ['comment', 'plain', 'punct', 'plain', 'keyword']);
  assert.deepEqual(highlight('{"a": 1}', 'json').map((token) => token.kind), ['punct', 'attr', 'punct', 'plain', 'number', 'punct']);
  assert.deepEqual(highlight('<a href="x">t</a>', 'html').map((token) => token.kind), ['tag', 'plain', 'attr', 'plain', 'string', 'tag', 'plain', 'tag', 'tag']);
});

test('tokens split into lines, a comment across lines kept a comment on each', () => {
  const lines = linesOf(highlight('/* one\ntwo */ x', 'c'));
  assert.deepEqual(lines, [[{ kind: 'comment', text: '/* one' }], [{ kind: 'comment', text: 'two */' }, { kind: 'plain', text: ' x' }]]);
});

test("words are cut where the app's marks match, the earliest first, the first mark winning a tie", () => {
  const marks = [
    { id: 'card', pattern: /\b([a-z]+)-(\d+)\b/ },
    { id: 'mention', pattern: /@([a-z-]+)/i },
  ];
  assert.deepEqual(marked('Ask @ana about shop-12, then shop-7.', marks), [
    'Ask ',
    { mark: 'mention', match: ['@ana', 'ana'] },
    ' about ',
    { mark: 'card', match: ['shop-12', 'shop', '12'] },
    ', then ',
    { mark: 'card', match: ['shop-7', 'shop', '7'] },
    '.',
  ]);
  assert.deepEqual(marked('nothing here', marks), ['nothing here']);
  assert.deepEqual(marked('a', [{ id: 'empty', pattern: /x*/ }]), ['a'], 'a match of nothing is passed over');
  assert.deepEqual(marked('', marks), []);
});

test("a document's contents are its headings numbered from its shallowest, the deepest left out", () => {
  const doc = parseMarkdown('# Title\n\n## One\n\n### One a\n\n#### Deep\n\n##### Deeper\n\n## Two\n\n### Two a\n\n### Two b');
  assert.deepEqual(contentsOf(doc).map((one) => `${one.number} ${one.text}`), ['1 Title', '1.1 One', '1.1.1 One a', '1.2 Two', '1.2.1 Two a', '1.2.2 Two b']);
  assert.deepEqual(contentsOf(parseMarkdown('### A\n\n### B')).map((one) => `${one.number}:${one.level}`), ['1:1', '2:1']);
  assert.deepEqual(contentsOf(parseMarkdown('words only')), []);
});

test('two pluses either side underline, as Mythwright writes it, and a plus alone or in a sum stays as it is', () => {
  assert.deepEqual(parseInline('an ++underlined++ word'), [{ kind: 'text', text: 'an ' }, { kind: 'ins', children: [{ kind: 'text', text: 'underlined' }] }, { kind: 'text', text: ' word' }]);
  assert.deepEqual(parseInline('1 + 2 and c++ code'), [{ kind: 'text', text: '1 + 2 and c++ code' }]);
});

for (const comment of ['<!-- one -->', '<!-- one --> <!-- two -->', '<!-- a\nb -->', '<!-- a\n\nb -->', '<!-- a --> words']) {
  test(`a comment ends on its closing line, before the next heading: ${JSON.stringify(comment)}`, () => {
    const doc = parseMarkdown(comment + '\n# Next');
    assert.deepEqual(doc.blocks, [{ kind: 'html', text: comment }, one('# Next')]);
  });
}

test('an unfinished comment still stops at a blank line, even with many more openers', () => {
  const doc = parseMarkdown('<!-- open\nmore\n\n'.repeat(10000) + '# Next');
  assert.equal(doc.blocks.length, 10001);
  assert.deepEqual(doc.blocks[0], { kind: 'html', text: '<!-- open\nmore' });
  assert.deepEqual(doc.blocks.at(-1), one('# Next'));
});
