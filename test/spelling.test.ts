// The browser's own spell check is off wherever words are written (moonglass-220), and an app turns it on. Read from the source, so a
// box added later is held to it by itself: every `<input>` that takes words, every `<textarea>` and everything `contentEditable`
// says `spellcheck`, and what it says is off unless the app asks. What a running page says is test/spelling.mjs's.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const FOLDERS = ['src', 'demo', 'starter', 'examples', 'scripts/panel'];
/** Kinds of input that take no words to be spelt. */
const NO_WORDS = new Set(['checkbox', 'radio', 'range', 'color', 'file', 'number', 'date', 'datetime-local', 'time', 'month', 'week', 'hidden', 'button', 'submit']);

const sources = (folder: string): string[] =>
  readdirSync(join(ROOT, folder), { recursive: true, encoding: 'utf8' })
    .filter((one) => one.endsWith('.tsx') && !/node_modules|\bout\b|\bdist\b/.test(one))
    .map((one) => join(folder, one));

/** The opening tag that begins at `from`: up to its own `>`, those inside braces and quotes passed by. */
function tagAt(text: string, from: number): string {
  let deep = 0;
  let quote = '';
  for (let at = from; at < text.length; at += 1) {
    const one = text[at]!;
    if (quote) {
      if (one === quote && text[at - 1] !== '\\') quote = '';
    } else if (one === "'" || one === '"' || one === '`') quote = one;
    else if (one === '{') deep += 1;
    else if (one === '}') deep -= 1;
    else if (one === '>' && deep === 0) return text.slice(from, at + 1);
  }
  return text.slice(from);
}

/** Every box that takes words in `text`, with what it says of spelling: null where it says nothing. */
export function boxesOf(text: string): { tag: string; says: string | null }[] {
  // Words about code are no code: lines of a comment are passed over.
  const code = text.replace(/^\s*(\/\/|\*|\/\*).*$/gm, (line) => ' '.repeat(line.length));
  const found: { tag: string; says: string | null }[] = [];
  for (const at of code.matchAll(/<(input|textarea|[a-z][a-z0-9]*)\b(?=[\s/>])/g)) {
    const tag = tagAt(code, at.index);
    const editable = /\bcontentEditable\b/i.test(tag);
    if (at[1] !== 'input' && at[1] !== 'textarea' && !editable) continue;
    if (editable && at[1] !== 'input' && at[1] !== 'textarea' && /<[a-z]/.test(tag.slice(1))) continue;
    const kind = /\btype="([^"]+)"/.exec(tag)?.[1];
    if (at[1] === 'input' && kind && NO_WORDS.has(kind)) continue;
    const own = /\bspellcheck=[{"]([^}"]*)[}"]/.exec(tag)?.[1] ?? (/\bspellcheck\b/.test(tag) ? 'true' : null);
    // What several boxes share is spread into each, and says it there.
    const shared = /\{\.\.\.(\w+)/.exec(tag)?.[1];
    const spread = own === null && shared && new RegExp(`${shared}\\s*=\\s*(\\([^)]*\\)\\s*=>\\s*\\(?)?\\{[\\s\\S]*?\\bspellcheck: false,`).test(code) ? 'false' : null;
    found.push({ tag, says: own ?? spread });
  }
  return found;
}

test('the reading finds a box however it is written, and what it says', () => {
  const says = (text: string) => boxesOf(text).map((one) => one.says);
  assert.deepEqual(says('<input class="a" onInput={(event) => a > b} />'), [null]);
  assert.deepEqual(says('<input\n  spellcheck={false}\n  value={x}\n/>'), ['false']);
  assert.deepEqual(says('<textarea spellcheck value="" />'), ['true']);
  assert.deepEqual(says('<input type="checkbox" /><input type="search" />'), [null]);
  assert.deepEqual(says('<div contentEditable role="textbox">'), [null]);
  assert.deepEqual(says('const common = { a: 1, spellcheck: false, b };\n<input type="text" {...common} />'), ['false']);
  assert.deepEqual(says('// <input /> in words\n<p>no box</p>'), []);
});

test('every box that takes words says the browser is not to check its spelling, or asks the app, which says no until it says yes', () => {
  const wrong: string[] = [];
  let boxes = 0;
  for (const file of FOLDERS.flatMap(sources)) {
    const text = readFileSync(join(ROOT, file), 'utf8');
    for (const { tag, says } of boxesOf(text)) {
      boxes += 1;
      const asked = says === 'spellcheck' && /\bspellcheck = false\b/.test(text);
      if (says !== 'false' && !asked) wrong.push(`${file}: ${tag.replace(/\s+/g, ' ').slice(0, 90)} says ${says ?? 'nothing'}`);
    }
  }
  assert.deepEqual(wrong, []);
  assert.ok(boxes > 70, `${boxes} boxes found`);
});

test('an app turns it on: the fields, the composers and the writer each take `spellcheck`', () => {
  const asks: Record<string, string[]> = {
    'src/preact/fields.tsx': ['export function TextBox(', 'export function TitleField('],
    'src/preact/composer.tsx': ['export function Composer('],
    'src/preact/markdowneditor.tsx': ['export function MarkdownEditor('],
    'src/preact/replybox.tsx': ['export function ReplyBox('],
    'src/preact/celledit.tsx': ['export function CellEdit('],
  };
  for (const [file, parts] of Object.entries(asks)) {
    const text = readFileSync(join(ROOT, file), 'utf8');
    for (const part of parts) {
      const from = text.indexOf(part);
      assert.ok(from >= 0 && /\bspellcheck = false\b/.test(text.slice(from, from + 900)), `${file}: ${part}…`);
    }
  }
  // Handed on by what holds a composer.
  for (const file of ['src/preact/comments.tsx', 'src/preact/commentedprose.tsx', 'src/preact/pins.tsx', 'src/preact/replies.tsx']) assert.match(readFileSync(join(ROOT, file), 'utf8'), /spellcheck=\{spellcheck\}/, file);
});
