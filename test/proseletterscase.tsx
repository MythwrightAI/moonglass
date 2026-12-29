// The page `test/prose.mjs` draws for lowered and raised letters (moonglass-412), by itself and apart from the demo's
// Readme: the same words with the marks and without them in each look of `Prose` and in a message list; a message list
// with the app's marks and links, a `MarkdownEditor` and a `CommentedProse`; a narrow box; and the sheet of the picture.

import { render } from 'preact';
import type { CommentSource, Thread } from '../src/core/comments.ts';
import type { Message, MessageSource } from '../src/core/messages.ts';
import { CommentedProse, MarkdownEditor, MessageList, Prose } from '../src/preact/index.ts';

const root = document.getElementById('root')!;
const NOW = new Date(2026, 11, 13, 15, 0).getTime();

export type Look = 'kit' | 'page' | 'article' | 'compact' | 'plain';

// Six lines, then a heading, a list and a table, a lowered and a raised letter in each line. Every line begins with a
// word of its own, so that where it stands can be asked.
const WRITTEN = [
  ...[1, 2, 3, 4, 5, 6].map((n) => `L${n} v<sub>n</sub> and x<sup>2</sup> gjpqy dbhkl${n < 6 ? '\\' : ''}`),
  '',
  '## H1 v<sub>n</sub> and x<sup>2</sup>',
  '',
  '- I1 a<sub>k</sub> and x<sup>2</sup>',
  '- I2 a<sub>p</sub> and d<sup>2</sup>',
  '',
  '| T1 v<sub>n</sub> | T2 x<sup>2</sup> |',
  '|---|---|',
  '| C1 a<sub>k</sub> | C2 m<sup>2</sup> |',
  '',
  'E1 the last words.',
].join('\n');

const without = (text: string) => text.replace(/<\/?su[bp]>/g, '');

const message = (id: string, text: string): Message => ({ id, author: 'ana', name: 'ana-lima', at: NOW - 3_600_000, text });
const sourceOf = (messages: readonly Message[]): MessageSource => ({ messages: () => messages, stands: () => 'here' });

function Words({ text, look }: { text: string; look: Look }) {
  return <Prose source={text} compact={look === 'compact'} plain={look === 'plain'} look={look === 'page' || look === 'article' ? look : undefined} />;
}

const show = (what: preact.ComponentChild, width = 600) => {
  render(null, root);
  render(<div style={{ width: `${width}px` }}>{what}</div>, root);
};

const thread: Thread = { id: 't1', anchor: { start: 0, end: 2, quote: 'vn' }, said: [{ id: 's1', who: 'Ana', text: 'Which n?', at: '14:00' }], resolved: false };
const done = () => true;
const comments: CommentSource = { threads: () => [thread], start: done, reply: done, resolve: done };

const FORMULA = 'v<sub>n</sub> = v<sub>0</sub> + a<sub>k</sub> t<sup>2</sup>';

declare global {
  interface Window {
    showWords(look: Look, letters: boolean): void;
    showMessages(letters: boolean): void;
    showMarked(): void;
    showEditor(): void;
    showCommented(): void;
    showNarrow(width: number): void;
    showSheet(): void;
  }
}

window.showWords = (look, letters) => show(<Words text={letters ? WRITTEN : without(WRITTEN)} look={look} />);

window.showMessages = (letters) => {
  const said = (text: string) => (letters ? text : without(text));
  show(
    <div style={{ height: '700px', display: 'flex', flexDirection: 'column' }}>
      <MessageList source={sourceOf([message('m1', said(WRITTEN)), message('m2', said('M1 after x<sup>2</sup>'))])} label="Messages" now={NOW} />
    </div>,
  );
};

window.showMarked = () =>
  show(
    <div style={{ height: '300px', display: 'flex', flexDirection: 'column' }}>
      <MessageList
        source={sourceOf([message('m1', 'For <sub>@ben</sub>: [v<sub>n</sub>](https://example.org/v) and x<sup>2</sup>')])}
        label="Messages"
        now={NOW}
        marks={[{ id: 'mention', pattern: /@\w+/, draw: (match) => <b class="case-mention">{match[0]}</b> }]}
        links={(_, drawn) => <span class="case-link">{drawn}</span>}
      />
    </div>,
  );

window.showEditor = () => show(<div style={{ height: '300px', display: 'flex', flexDirection: 'column' }}><MarkdownEditor label="Notes" value="Water is <sup>2</sup>H<sub>2</sub>O." view="both" onChange={() => {}} /></div>, 900);

window.showCommented = () =>
  show(
    <CommentedProse source={comments} label="Guide" me="Ada" people={[]}>
      <Prose source="The speed v<sub>n</sub> of the car." />
    </CommentedProse>,
    900,
  );

window.showNarrow = (width) => show(<Words text="aaa bbb ccc x<sup>2</sup> ddd eee v<sub>n</sub> fff" look="kit" />, width);

// The picture: a sentence before and after, a heading, a list, a table and, as a message has them at the smallest size a
// look has (0.9), a formula beside the same in plain letters.
window.showSheet = () =>
  show(
    <div style={{ padding: '16px', display: 'grid', gap: '16px' }}>
      <Prose source={'Before: the speed v\\<sub>n\\</sub>, the force a\\<sub>k\\</sub> and x\\<sup>2\\</sup>.\n\nNow: the speed v<sub>n</sub>, the force a<sub>k</sub> and x<sup>2</sup>.'} />
      <Prose source={'## Energy at v<sub>n</sub> is x<sup>2</sup>\n\n- <sup>2</sup>H is heavier than <sup>1</sup>H\n- log<sub>2</sub> of 10<sup>-6</sup>, **a<sub>k</sub><sup>2</sup>**\n\n| v<sub>n</sub> | x<sup>2</sup> |\n|---|---|\n| a<sub>k</sub> | m<sup>3</sup> |'} />
      <div style={{ '--mg-size': '0.9' }}>
        <Prose compact source={`${FORMULA}\\\nvn = v0 + ak t2\\\n${FORMULA}\\\ngjpqy dbhkl gjpqy dbhkl\\\n${FORMULA}`} />
      </div>
    </div>,
    420,
  );
