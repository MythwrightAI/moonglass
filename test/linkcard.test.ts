// Links drawn as cards (moonglass-178, decision 0195): which of a page's paragraphs are links alone, what makes a run of
// cards and what ends it, and what a card does with an address it may not follow or load. How a card and a feed are drawn
// is measured by test/linkcards.mjs.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Block } from '../src/core/markdown.ts';
import { parseMarkdown } from '../src/core/markdown.ts';
import type { CardRun } from '../src/core/linkcards.ts';
import { cardAddresses, cardRuns, linksAlone, plainPress } from '../src/core/linkcards.ts';

const blocksOf = (source: string) => parseMarkdown(source).blocks;
/** Every link a card, said by its address, but one whose address holds "plain". */
const cardOf = (link: { href: string }) => (link.href.includes('plain') ? null : link.href);
/** The pieces of a page in short: a run as its cards, a paragraph as its links' addresses or its first words. */
const said = (pieces: readonly (Block | CardRun<string>)[]) =>
  pieces.map((one) => {
    if (one.kind === 'cards') return one.cards.map((each) => each.card);
    const links = linksAlone(one);
    return links ? `as written: ${links.map((link) => link.href).join(' ')}` : one.kind;
  });

const A = '[A](https://a.example)';
const B = '[B](https://b.example)';
const C = '[C](https://c.example)';
const PLAIN = '[P](https://plain.example)';

test('a paragraph of one link, or of links with a line break between each, is links alone', () => {
  const alone = (source: string) => linksAlone(blocksOf(source)[0]!)?.map((link) => link.href) ?? null;
  assert.deepEqual(alone(A), ['https://a.example']);
  assert.deepEqual(alone('https://bare.example/page'), ['https://bare.example/page']);
  assert.deepEqual(alone(`${A}  \n${B}`), ['https://a.example', 'https://b.example']);
  assert.deepEqual(alone(`${A}\\\n${B}`), ['https://a.example', 'https://b.example']);
});

test('a link among words, beside another on its line, named with @ or in a heading is not a link alone', () => {
  for (const source of [`See ${A}`, `${A}.`, `${A} ${B}`, `${A}\n${B}`, `${A}  \nand ${B}`, `@${A}`, `# ${A}`, `**${A}**`, 'Words']) {
    assert.equal(linksAlone(blocksOf(source)[0]!), null, source);
  }
});

test('cards that follow one another are one run, in one paragraph or several', () => {
  assert.deepEqual(said(cardRuns(blocksOf(`${A}\n\n${B}  \n${C}`), cardOf)), [['https://a.example', 'https://b.example', 'https://c.example']]);
});

test('anything else between two cards ends the run', () => {
  assert.deepEqual(said(cardRuns(blocksOf(`${A}\n\nWords\n\n${B}\n\n---\n\n${C}`), cardOf)), [['https://a.example'], 'paragraph', ['https://b.example'], 'rule', ['https://c.example']]);
});

test('a link the app gives no card stays as it is written, in its place, and ends the run', () => {
  assert.deepEqual(said(cardRuns(blocksOf(`${A}\n\n${PLAIN}\n\n${B}`), cardOf)), [['https://a.example'], 'as written: https://plain.example', ['https://b.example']]);
  assert.deepEqual(said(cardRuns(blocksOf(`${A}  \n${PLAIN}  \n${PLAIN}  \n${B}`), cardOf)), [['https://a.example'], 'as written: https://plain.example https://plain.example', ['https://b.example']]);
});

test('a paragraph with no card in it is the very block that was read', () => {
  const blocks = blocksOf(`Words\n\n${PLAIN}  \n${PLAIN}`);
  const pieces = cardRuns(blocks, cardOf);
  assert.equal(pieces.length, 2);
  assert.equal(pieces[0], blocks[0]);
  assert.equal(pieces[1], blocks[1]);
});

test('a block the app draws as something else is never asked about', () => {
  const blocks = blocksOf(`${A}\n\n${B}`);
  const asked: string[] = [];
  const pieces = cardRuns(blocks, (link) => (asked.push(link.href), link.href), (one) => one === blocks[0]);
  assert.equal(pieces[0], blocks[0]);
  assert.deepEqual(asked, ['https://b.example']);
});

test('a link whose card fails is drawn as it is written', () => {
  const pieces = cardRuns(blocksOf(`${A}\n\n${B}`), (link) => {
    if (link.href.includes('a.')) throw new Error('no card');
    return link.href;
  });
  assert.deepEqual(said(pieces), ['as written: https://a.example', ['https://b.example']]);
});

test('the same link twice in a run has a key of its own each time', () => {
  const [run] = cardRuns(blocksOf(`${A}\n\n${A}\n\n${B}`), cardOf) as CardRun<string>[];
  assert.equal(new Set(run!.cards.map((one) => one.key)).size, 3);
});

test('an address a page may not follow never becomes a card’s link', () => {
  for (const href of ['javascript:alert(1)', ' java\nscript:alert(1)', 'data:text/html,x', 'vbscript:x', 'file:///etc/passwd', '']) {
    assert.equal(cardAddresses({ href }).href, null, href);
  }
  assert.equal(cardAddresses({ href: 'https://a.example/x' }).href, 'https://a.example/x');
});

test('a picture or an icon a page may not load is left out', () => {
  const bad = cardAddresses({ href: 'https://a.example', icon: 'javascript:x', picture: 'data:text/html,x' });
  assert.equal(bad.icon, null);
  assert.equal(bad.picture, null);
  const none = cardAddresses({ href: 'https://a.example' });
  assert.equal(none.icon, null);
  assert.equal(none.picture, null);
  const good = cardAddresses({ href: 'https://a.example', icon: 'data:image/png;base64,AA', picture: '/kept/a.jpg' });
  assert.equal(good.icon, 'data:image/png;base64,AA');
  assert.equal(good.picture, '/kept/a.jpg');
});

test('only a plain press is the app’s to take: one with a key held or another button is the browser’s', () => {
  const press = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };
  assert.equal(plainPress(press), true);
  for (const held of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey'] as const) assert.equal(plainPress({ ...press, [held]: true }), false, held);
  assert.equal(plainPress({ ...press, button: 1 }), false);
});
