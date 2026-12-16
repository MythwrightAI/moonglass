// A document written in Markdown and kept (moonglass-165), pure: a list that goes on as Enter is pressed in it and ends on an empty
// item, the kind of line the caret is in, a task ticked in the words as it is ticked where they are read, how many words there
// are, and the least part of a text that a change touched, so that it is put in as one edit the browser's undo takes back.
// Drawn by `src/preact/markdowneditor.tsx`; what each tool does to the words is `format.ts`.

import type { Written } from './format.ts';

/** How a line of a list begins: its room before, its mark, and a task's box. */
const ITEM = /^(\s*)([-*+]|\d+[.)]|>)( \[[ xX]\])?( +)/;

/**
 * What Enter does in a list, a to-do list or a quote: the next line begun as the one the caret is in was (the next number, an
 * empty box); in an item with nothing written after its mark, the mark taken away and the list ended. Null outside a list or
 * with words chosen.
 */
export function listGoesOn({ text, start, end }: Written): Written | null {
  if (start !== end) return null;
  const from = text.lastIndexOf('\n', start - 1) + 1;
  const line = text.slice(from, start);
  const begun = ITEM.exec(line);
  if (!begun) return null;
  const [whole, room, mark, box, gap] = begun as unknown as [string, string, string, string | undefined, string];
  if (!line.slice(whole.length).trim() && !text.slice(start).split('\n')[0]!.trim()) {
    return { text: text.slice(0, from) + text.slice(start), start: from, end: from };
  }
  const numbered = /^(\d+)([.)])$/.exec(mark);
  const next = `${room}${numbered ? `${Number(numbered[1]) + 1}${numbered[2]}` : mark}${box ? ' [ ]' : ''}${gap}`;
  const at = start + 1 + next.length;
  return { text: `${text.slice(0, start)}\n${next}${text.slice(start)}`, start: at, end: at };
}

/** The kind of the line the caret is in, as the kinds of line are named (`format.ts`): a heading, a list, a quote, or words. */
export function lineKindAt(text: string, at: number): string {
  const line = text.slice(text.lastIndexOf('\n', at - 1) + 1).split('\n')[0]!;
  const heading = /^(#{1,3}) /.exec(line);
  if (heading) return `h${heading[1]!.length}`;
  if (/^\s*[-*+] \[[ xX]\] /.test(line)) return 'todo';
  if (/^\s*[-*+] /.test(line)) return 'bullets';
  if (/^\s*\d+[.)] /.test(line)) return 'numbers';
  if (line.startsWith('>')) return 'quote';
  return 'text';
}

/** The words with the task at `index` (counted from the top, outside code) ticked or not. */
export function taskTicked(text: string, index: number, done: boolean): string {
  let fenced = false;
  let seen = -1;
  return text
    .split('\n')
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
      if (fenced) return line;
      const task = /^(\s*[-*+] \[)([ xX])(\] )/.exec(line);
      if (!task) return line;
      seen += 1;
      return seen === index ? `${task[1]}${done ? 'x' : ' '}${task[3]}${line.slice(task[0].length)}` : line;
    })
    .join('\n');
}

/** How many words there are, marks and addresses not counted. */
export function wordsIn(text: string): number {
  return text
    .replace(/\]\([^)]*\)/g, ' ')
    .split(/\s+/)
    .filter((one) => /[\p{L}\p{N}]/u.test(one)).length;
}

/** The least of `was` a change made into `now` touched: where it begins and ends in `was`, and what stands there now. */
export function changedPart(was: string, now: string): { from: number; to: number; text: string } {
  let from = 0;
  while (from < was.length && from < now.length && was[from] === now[from]) from += 1;
  let tail = 0;
  while (tail < was.length - from && tail < now.length - from && was[was.length - 1 - tail] === now[now.length - 1 - tail]) tail += 1;
  return { from, to: was.length - tail, text: now.slice(from, now.length - tail) };
}
