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

/** Each letter but the ' with the kind it is coloured as, so a line can be held beside the same line without its '. */
const inks = (code: string, lang: string) => highlight(code, lang)
  .flatMap((token) => [...token.text].map((letter) => `${letter} ${token.kind}`)).filter((one) => !one.startsWith("' "));
const numbers = (code: string, lang: string) => highlight(code, lang).filter((token) => token.kind === 'number').map((token) => token.text);
const strings = (code: string, lang: string) => highlight(code, lang).filter((token) => token.kind === 'string').map((token) => token.text);
const whole = (code: string, lang: string) => assert.equal(highlight(code, lang).map((token) => token.text).join(''), code, `${lang}: ${code}`);

test("in C and C++ a ' between two digits belongs to the number", () => {
  for (const lang of ['c', 'h', 'cpp', 'c++', 'C++']) {
    for (const number of ["100'000", "0xFF'FF", "0b1010'1010", "1'000'000", "1'000.5'5", "1e1'0", ".5'5", "1'000u"]) {
      assert.deepEqual(highlight(number, lang), [{ kind: 'number', text: number }], `${lang}: ${number}`);
      const line = `int n = ${number}; return n; // done`;
      assert.deepEqual(numbers(line, lang), [number], `${lang}: ${line}`);
      assert.deepEqual(inks(line, lang), inks(line.replaceAll("'", ''), lang), `${lang}: ${line}`);
      whole(line, lang);
    }
    const two = "f(100'000, 0xFF'FF); return 1;";
    assert.deepEqual(numbers(two, lang), ["100'000", "0xFF'FF", '1'], lang);
    assert.deepEqual(inks(two, lang), inks(two.replaceAll("'", ''), lang), lang);
    whole(two, lang);
  }
});

test("a ' with no digit after it is not the number's, and a letter in quotes after a number stays a text", () => {
  assert.deepEqual(numbers("x = 1';", 'cpp'), ['1']);
  assert.deepEqual(numbers("x = 0x'F';", 'cpp'), ['0x']);
  for (const lang of ['js', 'cpp']) {
    assert.deepEqual(numbers("f(1,'a')", lang), ['1'], lang);
    assert.deepEqual(strings("f(1,'a')", lang), ["'a'"], lang);
    whole("f(1,'a')", lang);
  }
});

test("a ' in a number is the start of a text in the languages that do not write numbers so", () => {
  for (const lang of ['js', 'ts', 'java', 'go', 'rust', 'cs', 'swift', 'zig']) {
    assert.deepEqual(highlight("100'000; x", lang), [{ kind: 'number', text: '100' }, { kind: 'string', text: "'000; x" }], lang);
  }
});

test("in Rust a ' before a name that is not closed after its first letter is a lifetime or a label, and plain", () => {
  for (const lang of ['rust', 'rs', 'Rust']) {
    for (const name of ["'a", "'static", "'_", "'outer", "'long_1", "'é"]) {
      assert.deepEqual(highlight(name, lang), [{ kind: 'plain', text: name }], `${lang}: ${name}`);
      const line = `&${name}; let n = 1; "s" // done`;
      assert.deepEqual(highlight(line, lang).slice(0, 2), [{ kind: 'punct', text: '&' }, { kind: 'plain', text: name }], line);
      assert.deepEqual(highlight(line, lang).slice(2), highlight(line.slice(1 + name.length), lang), `${lang}: ${line}`);
      whole(line, lang);
    }
    for (const line of ["fn f<'a>(x: &'a str) -> &'a str { x }", "'outer: loop { break 'outer; }", "impl Foo<'_> for &'static str {}"]) {
      assert.deepEqual(strings(line, lang), [], `${lang}: ${line}`);
      whole(line, lang);
    }
    assert.deepEqual(highlight("x: &'a str) {", lang).map((token) => `${token.kind}:${token.text}`),
      ['plain:x', 'punct::', 'plain: ', 'punct:&', "plain:'a str", 'punct:)', 'plain: ', 'punct:{']);
  }
});

test('in Rust a letter in quotes is still a text', () => {
  for (const text of ["'x'", "'_'", "'é'", "'😀'", "'\\n'", "'\\''", "'\\u{1F600}'", "b'a'"]) {
    const quoted = text.replace(/^b/, '');
    assert.deepEqual(strings(text, 'rust'), [quoted], text);
    const line = `let c = ${text}; let d = 1;`;
    assert.deepEqual(strings(line, 'rs'), [quoted], line);
    assert.deepEqual(numbers(line, 'rs'), ['1'], line);
    whole(line, 'rs');
  }
});

test('the kind written after a number takes digits, in every language written like C', () => {
  for (const lang of ['rust', 'rs', 'c', 'cpp', 'js', 'go', 'zig', 'wgsl']) {
    for (const number of ['1u8', '10i32', '2.5f64', '0xFFu16', '1_000i64']) {
      assert.deepEqual(highlight(number, lang), [{ kind: 'number', text: number }], `${lang}: ${number}`);
      const line = `a = ${number} + b;`;
      assert.deepEqual(numbers(line, lang), [number], `${lang}: ${line}`);
      whole(line, lang);
    }
    assert.deepEqual(numbers('1u8, 2.5f64', lang), ['1u8', '2.5f64'], lang);
  }
  assert.deepEqual(numbers('x = 1u8', 'py'), ['1u'], 'another family reads numbers as it did');
});

// A letter lower or higher (moonglass-412): exactly <sub>, </sub>, <sup> and </sup>, and nothing else in angle brackets.
const low = (...children: Inline[]): Inline => ({ kind: 'sub', children });
const high = (...children: Inline[]): Inline => ({ kind: 'sup', children });
const lowered = (said: string) => low(text(said));
const raised = (said: string) => high(text(said));

test('<sub> draws what is in it lower and <sup> higher, the letters alone as plain words', () => {
  assert.deepEqual(parseInline('v<sub>n</sub> and x<sup>2</sup>.'), [text('v'), lowered('n'), text(' and x'), raised('2'), text('.')]);
  assert.equal(plainOf(parseInline('a<sub>k</sub>x<sup>2</sup>')), 'akx2');
});

test('nothing else in angle brackets is read, and stays the words it is', () => {
  for (const said of [
    '<SUB>n</SUB>', '<Sup>2</Sup>', '<sub class="x">n</sub>', '<sub >n</sub>', '<sub>n</sub >', '< sub>n</sub>', '<sub/>', '<sub onclick="alert(1)">n</sub>',
    '<b>n</b>', '<br>', '<script>alert(1)</script>',
  ]) {
    assert.deepEqual(parseInline(`a ${said} b`), [text(`a ${said} b`)], said);
  }
});

test('an opener goes with the next closer of its kind, and one before another opener is words', () => {
  assert.deepEqual(parseInline('a<sub>b<sub>c</sub>d</sub>'), [text('a<sub>b'), lowered('c'), text('d</sub>')]);
  assert.deepEqual(parseInline('a<sup>b<sub>c</sub>d</sup>'), [text('a<sup>b'), lowered('c'), text('d</sup>')]);
  assert.deepEqual(parseInline('<sub>a</sup>b</sub>'), [low(text('a</sup>b'))]);
  assert.deepEqual(parseInline('<sub>a</sub>b</sub>'), [lowered('a'), text('b</sub>')]);
});

test('a closer in a code span or after a backslash is none, and \\<sub> is words', () => {
  assert.deepEqual(parseInline('<sub>`</sub>`'), [text('<sub>'), { kind: 'code', text: '</sub>' }]);
  assert.deepEqual(parseInline('<sub>a`</sub>`b</sub>'), [low(text('a'), { kind: 'code', text: '</sub>' }, text('b'))]);
  assert.deepEqual(parseInline('<sub>a\\</sub>'), [text('<sub>a</sub>')]);
  assert.deepEqual(parseInline('\\<sub>a</sub>'), [text('<sub>a</sub>')]);
  assert.deepEqual(parseInline('`<sub>`a</sub>'), [{ kind: 'code', text: '<sub>' }, text('a</sub>')]);
});

test('words, emphasis, strong, struck, underlined, code and links may stand in it, and it in them', () => {
  assert.deepEqual(parseInline('<sup>*a* **b** ~~c~~ ++d++ `e` [f](/g)</sup>'), [
    high(
      { kind: 'em', children: [text('a')] }, text(' '), { kind: 'strong', children: [text('b')] }, text(' '), { kind: 'del', children: [text('c')] }, text(' '),
      { kind: 'ins', children: [text('d')] }, text(' '), { kind: 'code', text: 'e' }, text(' '), { kind: 'link', href: '/g', children: [text('f')] },
    ),
  ]);
  assert.deepEqual(parseInline('**x<sup>2</sup>**'), [{ kind: 'strong', children: [text('x'), raised('2')] }]);
  assert.deepEqual(parseInline('[v<sub>n</sub>](/v)'), [{ kind: 'link', href: '/v', children: [text('v'), lowered('n')] }]);
  assert.deepEqual(parseInline('<sup>www.example.org</sup>'), [high({ kind: 'link', href: 'https://www.example.org', children: [text('www.example.org')] })]);
});

test('with an image, a footnote, a line break or nothing but spaces in it, all of it stays as written', () => {
  const image: Inline = { kind: 'image', src: '/i.png', alt: 'i' };
  assert.deepEqual(parseInline('<sub>a ![i](/i.png)</sub>'), [text('<sub>a '), image, text('</sub>')]);
  assert.deepEqual(parseInline('<sub>**![i](/i.png)**</sub>'), [text('<sub>'), { kind: 'strong', children: [image] }, text('</sub>')]);
  assert.deepEqual(parseInline('<sup>[^a]</sup>'), [text('<sup>'), { kind: 'footref', label: 'a' }, text('</sup>')]);
  assert.deepEqual(parseInline('<sub>a  \nb</sub>'), [text('<sub>a'), { kind: 'break' }, text('b</sub>')]);
  assert.deepEqual(parseInline('<sub>a\\\nb</sub>'), [text('<sub>a'), { kind: 'break' }, text('b</sub>')]);
  assert.deepEqual(parseInline('<sub></sub> <sup>   </sup>'), [text('<sub></sub> <sup>   </sup>')]);
});

test('one left open, and a closer alone, are words', () => {
  for (const said of ['a <sub> b', 'a </sub> b', 'a <sup>b</sub>']) assert.deepEqual(parseInline(said), [text(said)], said);
});

test('a letter lower or higher counts among the 100 marks in each other', () => {
  const inside = (times: number) => {
    let node = parseInline(`${'['.repeat(times)}<sub>a</sub>${'](/x)'.repeat(times)}`)[0]!;
    while (node.kind === 'link') node = node.children[0]!;
    return node.kind;
  };
  assert.equal(inside(99), 'sub');
  assert.equal(inside(100), 'text');
});

test('a line beginning with one of the four is a paragraph, not a block of HTML, and ends none', () => {
  for (const [mark, kind] of [['<sub>', low], ['<sup>', high]] as const) {
    const close = mark.replace('<', '</');
    assert.deepEqual(parseMarkdown(`${mark}2${close}H is heavier.`).blocks, [{ kind: 'paragraph', children: [kind(text('2')), text('H is heavier.')] }]);
    assert.deepEqual(parseMarkdown(`Heavy water:\n${mark}2${close}H.`).blocks, [{ kind: 'paragraph', children: [text('Heavy water: '), kind(text('2')), text('H.')] }]);
    assert.deepEqual(one(`${close} alone`), { kind: 'paragraph', children: [text(`${close} alone`)] });
    assert.deepEqual(one(`   ${mark}`), { kind: 'paragraph', children: [text(mark)] });
  }
  for (const line of ['<sub class="x">n</sub>', '<SUB>n</SUB>', '<sub >n', '<sub', '<div><sub>n</sub></div>', '<subtle>']) assert.equal(one(line).kind, 'html', line);
  assert.equal(parseMarkdown('words\n<sub class="x">n</sub>').blocks[1]!.kind, 'html');
  // In HTML that has begun, such a line stays the box's, as before.
  assert.deepEqual(parseMarkdown('<div>\n<sub>n</sub>').blocks, [{ kind: 'html', text: '<div>\n<sub>n</sub>' }]);
});

test('in a heading, a list, a quote, a table and a footnote they are read as in a paragraph', () => {
  const said = [text('x'), raised('2')];
  const heading = one('# x<sup>2</sup>') as Extract<Block, { kind: 'heading' }>;
  assert.deepEqual([heading.id, heading.children], ['x2', said]);
  assert.equal(contentsOf(parseMarkdown('# x<sup>2</sup>'))[0]!.text, 'x2');
  const list = one('- <sup>2</sup>H') as Extract<Block, { kind: 'list' }>;
  assert.deepEqual(list.items[0]!.children, [{ kind: 'paragraph', children: [raised('2'), text('H')] }]);
  assert.deepEqual(one('> a\n<sup>2</sup>'), { kind: 'quote', children: [{ kind: 'paragraph', children: [text('a '), raised('2')] }] });
  assert.deepEqual(one('| a |\n|---|\n<sup>2</sup> | b'), { kind: 'table', align: [null], head: [[text('a')]], rows: [[[raised('2')]]] });
  assert.deepEqual(one('| v<sub>n</sub> |\n|---|'), { kind: 'table', align: [null], head: [[text('v'), lowered('n')]], rows: [] });
  const noted = parseMarkdown('a[^1]\n\n[^1]: <sup>2</sup>H');
  assert.deepEqual(noted.footnotes[0]!.children, [{ kind: 'paragraph', children: [raised('2'), text('H')] }]);
});

test('100,000 openers never closed, or with one closer at the end, are read in under a second', () => {
  for (const source of [`${'<sub>'.repeat(100_000)}x`, `${'<sub>'.repeat(100_000)}x</sub>`, `${'<sup>`'.repeat(100_000)}x</sup>`]) {
    const from = performance.now();
    parseMarkdown(source);
    const took = performance.now() - from;
    assert.ok(took < 1000, `${source.slice(0, 12)}… took ${took.toFixed(0)} ms`);
  }
});
