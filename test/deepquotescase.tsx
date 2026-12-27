// The page `test/deepquotes.mjs` draws: a message list 600 px wide with ten messages of very deep quotes, lists and tasks,
// or one text drawn by `Prose` in each of its looks.

import { render } from 'preact';
import type { Message, MessageSource } from '../src/core/messages.ts';
import { MessageList, Prose } from '../src/preact/index.ts';

const root = document.getElementById('root')!;
const NOW = new Date(2026, 11, 13, 15, 0).getTime();

const nine = (mark: string, ...lines: string[]) => lines.map((line) => mark.repeat(9) + line).join('\n');
const TABLE = ['| one | two | three | four | five | six | seven | eight |', `|${'---|'.repeat(8)}`, `|${' a long cell of words |'.repeat(8)}`];
const CODE = ['```', 'x = '.repeat(60), '```'];

// 4,000 quote marks, 2,000 list marks and 2,000 task marks among the first eight; wide things nine deep in three of them.
const WORDS = [
  `${'> '.repeat(1000)}the first`,
  `${'> '.repeat(1000)}${'w'.repeat(400)}`,
  `${'> '.repeat(1000)}the third\n\n${nine('> ', ...TABLE)}`,
  `${'> '.repeat(1000)}the fourth\n\n${nine('> ', ...CODE)}`,
  `${'- '.repeat(1000)}the fifth`,
  `${'- '.repeat(1000)}the sixth\n\n${nine('- ', 'w'.repeat(400))}`,
  `${'- [ ] '.repeat(1000)}the seventh`,
  `${'- [x] '.repeat(1000)}the eighth`,
  `${'1. '.repeat(20)}numbered\n\n${nine('- [ ] ', 'w'.repeat(200))}\n\n${'- [ ] '.repeat(9)}\n${CODE.map((line) => ' '.repeat(18) + line).join('\n')}`,
  'The words of message ten.',
];
// And all 4,000 quote marks in one message, with words after it.
const ONE = [`${'> '.repeat(4000)}the first`, 'The words of message ten.'];

const sourceOf = (words: readonly string[], lastId: number): MessageSource => {
  const messages: Message[] = words.map((text, n) => ({ id: `m${lastId - words.length + n + 1}`, author: n % 2 ? 'ana' : 'ben', name: n % 2 ? 'ana-lima' : 'ben-okafor', at: NOW - (words.length - n) * 3_600_000, text }));
  return { messages: () => messages, stands: () => 'here' };
};
const sources = { ten: sourceOf(WORDS, 10), one: sourceOf(ONE, 10) };

declare global {
  interface Window {
    showList(which: keyof typeof sources): void;
    showProse(text: string, look: 'plain' | 'compact' | 'page' | 'article'): void;
  }
}

window.showList = (which) => {
  render(null, root);
  render(
    <div style={{ width: '600px', height: '700px', display: 'flex', flexDirection: 'column' }}>
      <MessageList source={sources[which]} label="Messages" now={NOW} />
    </div>,
    root,
  );
};

window.showProse = (text, look) => {
  render(null, root);
  render(
    <div style={{ width: '600px' }}>
      <Prose source={text} compact={look === 'compact'} look={look === 'page' || look === 'article' ? look : undefined} onTask={() => {}} />
    </div>,
    root,
  );
};
