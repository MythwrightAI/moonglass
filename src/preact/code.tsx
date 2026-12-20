// A text of code shown, or edited (decision 0087): its lines coloured by language beside their numbers, drawn a row at
// a time so a long file stays fast; a search (Ctrl+F) with Enter and Shift+Enter between what it finds. Editable, the
// words are a browser's own text box laid over the coloured lines, its letters clear and its caret and choice seen, so
// typing, choosing, the clipboard and undo (Ctrl+Z, Ctrl+Shift+Z) are the browser's; Tab indents the lines chosen and
// Shift+Tab takes an indent off, Esc gives Tab back to the page. The rules are `core/code.ts`.

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { CodeMark, CodeProblem } from '../core/code.ts';
import { codeLines, columnOf, indented, lineStarts, matchesIn, matchesOnLine, matchesSaid, matchStep, placeOf, problemSpan, problemStep } from '../core/code.ts';
import type { CodeToken } from '../core/highlight.ts';
import { windowOf } from '../core/windowed.ts';
import { languageLines, type CodeLanguage } from '../core/language.ts';
import { useCodeHelp } from './codehelp.tsx';
import { IconButton } from './head.tsx';
import { useRowHeight, useScale } from './scale.ts';

export interface CodeViewProps {
  text: string;
  /** Its language, for its colours (`ts`, `rust`, `python`, `sql`, …); plain where the highlighter knows none. */
  lang?: string;
  /** App language in place of lang. Ctrl+Space offers, F1 explains, F12 follows, Alt+Left returns. */
  language?: CodeLanguage;
  label: string;
  /** Edited in place; read only by default. */
  editable?: boolean;
  /** Told the text as it is edited. */
  onChange?: (text: string) => void;
  /**
   * What is wrong with it, or worth saying, each on its line: the line's number and the letters it is about are marked, and
   * each is a line under the code that goes there as it is pressed. F8 and Shift+F8 go from one to the next.
   */
  problems?: readonly CodeProblem[];
  /**
   * Lines marked by the app, with nothing wrong of them: the one being run, where it stops. Each is tinted with an arrow by its
   * number. The first is kept in sight as it goes from line to line, unless the keyboard is in the code.
   */
  marks?: readonly CodeMark[];
  /** The search over it; on by default. */
  find?: boolean;
  /** The tallest the box grows before it scrolls, as CSS. */
  tall?: string;
  /** What heads the bar. */
  head?: ComponentChildren;
  /**
   * `box` (the usual): a bordered box under its bar. `page` (decision 0126, gap 159): a file filling its page as
   * Mythwright's editor draws it, no box or bar, its lines at 12.5 px on 1.55 with 4 px over and under them, the
   * numbers in a gutter ruled off at their right; the search floats at its top right only once Ctrl+F asks for it.
   */
  look?: 'box' | 'page';
}

/** A line's tokens in their colours, what the search found marked over them. */
function Line({ tokens, marks }: { tokens: readonly CodeToken[]; marks: ReadonlyArray<readonly [number, number]> }) {
  if (!marks.length) return <>{tokens.length ? tokens.map((one, k) => (one.kind === 'plain' ? one.text : <span key={k} class={`mg-tok-${one.kind}`}>{one.text}</span>)) : ' '}</>;
  // Each token cut where a mark begins or ends.
  const out: ComponentChildren[] = [];
  let at = 0;
  let k = 0;
  for (const one of tokens) {
    const end = at + one.text.length;
    let from = at;
    while (from < end) {
      const mark = marks.find(([a, b]) => a <= from && from < b);
      const next = mark ? Math.min(end, mark[1]) : Math.min(end, ...marks.map(([a]) => a).filter((a) => a > from), end);
      const text = one.text.slice(from - at, next - at);
      const drawn = one.kind === 'plain' ? text : <span class={`mg-tok-${one.kind}`}>{text}</span>;
      out.push(mark ? <mark key={k++}>{drawn}</mark> : <span key={k++}>{drawn}</span>);
      from = next;
    }
    at = end;
  }
  return <>{out}</>;
}

const NONE: readonly CodeProblem[] = [];
const UNMARKED: readonly CodeMark[] = [];

/**
 * Code shown or edited, coloured by its language, with line numbers and a search.
 * @panel
 * @also editor, source, syntax highlighting, script, JSON, autocomplete, suggestions, go to definition, errors marked on lines, problems, warnings, lint
 * @not code and plain text; not words with formatting.
 */
export function CodeView({ text: given, language, lang = '', label, editable = false, onChange, problems = NONE, marks: lineMarks = UNMARKED, find = true, tall, head, look = 'box' }: CodeViewProps) {
  const title = language?.names?.[0] ?? lang;
  const paged = look === 'page';
  // What is shown: the app's text, or what the person typed since.
  const [text, setText] = useState(given);
  const last = useRef(given);
  if (given !== last.current) {
    last.current = given;
    if (given !== text) setText(given);
  }
  const prior = useRef<ReturnType<typeof languageLines> | undefined>(undefined);
  const lines = useMemo(() => {
    if (language) return languageLines(text, language, prior.current);
    const coloured = codeLines(text, lang);
    return { rows: text.split('\n'), line: (i: number) => coloured[i]! };
  }, [text, lang, language]);
  useLayoutEffect(() => {
    prior.current = 'states' in lines ? lines : undefined;
  }, [lines]);
  const starts = useMemo(() => lineStarts(text), [text]);
  const [sought, setSought] = useState('');
  const matches = useMemo(() => matchesIn(text, sought), [text, sought]);
  const [foundAt, setFoundAt] = useState<number | null>(null);
  const boxRow = useRowHeight(18);
  const { size } = useScale();
  // A page's lines are as tall as their words make them (12.5 px on 1.55), not rounded to whole pixels.
  const row = paged ? 12.5 * 1.55 * size : boxRow;
  // A page's search is shown only once asked for.
  const [finding, setFinding] = useState(false);
  // The room over the first line and under the last on a page, as Mythwright's editor keeps it.
  const pad = paged ? 4 : 0;
  const box = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [view, setView] = useState({ top: 0, height: language ? 0 : 400 });
  useLayoutEffect(() => {
    const el = box.current!;
    const read = () => setView((was) => (was.top === el.scrollTop && was.height === el.clientHeight ? was : { top: el.scrollTop, height: el.clientHeight }));
    const watch = new ResizeObserver(read);
    watch.observe(el);
    el.addEventListener('scroll', read, { passive: true });
    read();
    return () => {
      watch.disconnect();
      el.removeEventListener('scroll', read);
    };
  }, []);
  // A page's search, drawn as it is asked for, takes the keyboard in the same turn.
  useLayoutEffect(() => {
    if (finding && field.current && document.activeElement !== field.current) {
      field.current.focus();
      field.current.select();
    }
  }, [finding]);
  // The app's text written into the box only when it is not what the box holds, so typing keeps its undo.
  useLayoutEffect(() => {
    if (area.current && area.current.value !== text) area.current.value = text;
  }, [text, editable]);

  const digits = String(lines.rows.length).length;
  /** Brings an offset's line into sight, a third of the way down where it was out of sight. */
  const reveal = (offset: number) => {
    const el = box.current;
    if (!el) return;
    const { line } = placeOf(starts, offset);
    const top = pad + line * row;
    if (top < el.scrollTop || top + row > el.scrollTop + el.clientHeight) el.scrollTop = Math.max(0, top - el.clientHeight / 3);
  };
  /** The search given the keyboard, shown first where it waits to be asked for. */
  const openFind = () => {
    // Where the field is drawn, it takes the keyboard at once, so what is typed next is never heard by the page's keys;
    // a page's search is drawn first and given it as it is drawn, before the next key is heard.
    if (field.current) {
      field.current.focus();
      field.current.select();
      return;
    }
    setFinding(true);
  };
  const findStep = (way: 1 | -1) => {
    const from = foundAt === null ? (area.current?.selectionStart ?? 0) : matches[foundAt]![0] + (way === 1 ? 1 : 0);
    const to = matchStep(matches, from, way);
    if (to === null) return;
    setFoundAt(to);
    const [a, b] = matches[to]!;
    reveal(a);
    if (area.current) area.current.setSelectionRange(a, b);
  };
  const marked = useMemo(() => {
    const by = new Map<number, CodeProblem[]>();
    for (const one of problems) by.set(one.line, [...(by.get(one.line) ?? []), one]);
    return by;
  }, [problems]);
  /** A problem's line in sight, with the keyboard on its letters. */
  const goTo = (one: CodeProblem) => {
    const line = Math.min(Math.max(1, one.line), starts.length) - 1;
    const start = starts[line]!;
    const words = text.slice(start, line + 1 < starts.length ? starts[line + 1]! - 1 : text.length);
    const [a, b] = problemSpan(words, one);
    reveal(start + a);
    if (area.current) {
      area.current.focus();
      area.current.setSelectionRange(start + Math.min(a, words.length), start + Math.min(b, words.length));
    } else box.current?.focus();
    went.current = one.line;
  };
  const shownMark = lineMarks[0]?.line;
  useLayoutEffect(() => {
    if (shownMark === undefined || !box.current || box.current.contains(document.activeElement)) return;
    reveal(starts[Math.min(Math.max(1, shownMark), starts.length) - 1]!);
  }, [shownMark]);
  // Where F8 goes on from, where nothing has a caret.
  const went = useRef(0);
  const onProblemKey = (event: KeyboardEvent): boolean => {
    if (event.key !== 'F8' || event.ctrlKey || event.metaKey || event.altKey || !problems.length) return false;
    const from = area.current ? placeOf(starts, area.current.selectionStart).line + 1 : went.current;
    const next = problemStep(problems, from, event.shiftKey ? -1 : 1);
    event.preventDefault();
    if (next) goTo(next);
    return true;
  };
  const list = useRef(`mg-code-problems-${++listed}`);
  const help = useCodeHelp(editable ? language : undefined, area, starts, row, reveal, list.current + '-offers');
  // A paste can put the caret beyond the previous scroll height. Wait for the new line starts and box.
  const edited = useRef(false);
  useLayoutEffect(() => {
    if (edited.current && area.current) reveal(area.current.selectionEnd);
    edited.current = false;
  }, [text]);
  const typed = (event?: Event) => {
    const now = area.current!.value;
    setText(now);
    setFoundAt(null);
    onChange?.(now);
    if (language && now !== text) edited.current = true;
    else reveal(area.current!.selectionEnd);
    if (language && event instanceof InputEvent) {
      if (!event.isComposing && event.inputType === 'insertText') help.suggest();
      else help.close();
    }
  };
  const onAreaKey = (event: KeyboardEvent) => {
    const el = area.current!;
    if (help.key(event) || onProblemKey(event)) return;
    if ((event.ctrlKey || event.metaKey) && event.key === 'f' && find) {
      event.preventDefault();
      openFind();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      box.current?.focus();
      return;
    }
    if (event.key !== 'Tab' || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    const { selectionStart: from, selectionEnd: to } = el;
    if (from === to && !event.shiftKey) {
      document.execCommand('insertText', false, '  ');
    } else {
      // The whole lines chosen, indented or not, put back as one change, so undo takes it back at once.
      const first = starts[placeOf(starts, from).line]!;
      const lastLine = placeOf(starts, Math.max(from, to - (to > from && text[to - 1] === '\n' ? 1 : 0))).line;
      const end = lastLine + 1 < starts.length ? starts[lastLine + 1]! - 1 : text.length;
      const region = text.slice(first, end);
      const made = indented(region, from - first, to - first, event.shiftKey);
      el.setSelectionRange(first, end);
      document.execCommand('insertText', false, made.text);
      el.setSelectionRange(first + made.from, first + made.to);
    }
    typed();
  };
  const onBoxKey = (event: KeyboardEvent) => {
    if (!editable && onProblemKey(event)) return;
    if ((event.ctrlKey || event.metaKey) && event.key === 'f' && find) {
      event.preventDefault();
      openFind();
    }
  };

  const sight = windowOf(Math.max(0, view.top - pad), view.height, row, lines.rows.length, language ? 0 : 16);
  const visible = useMemo(() => lines.rows.slice(sight.first, sight.last).map((_, k) => lines.line(sight.first + k)),
    [lines, sight.first, sight.last]);
  const longest = useMemo(() => lines.rows.reduce((most, one) => Math.max(most, language && one.includes('\t') ? columnOf(one, one.length) : one.length), 0), [lines]);
  return (
    <div class={`mg-code${editable ? ' is-editable' : ''}`} data-language={language ? '' : undefined} data-look={paged ? 'page' : undefined} style={{ '--mg-code-digits': String(Math.max(paged ? 1 : 2, digits)) }}>
      {(paged ? find && finding : find || head) && (
        <div class="mg-code-bar">
          {head}
          {find && (
            <span class="mg-code-find">
              <input
                spellcheck={false}
                ref={field}
                type="search"
                class="mg-code-find-field"
                placeholder="Find"
                aria-label={`Find in ${label}`}
                value={sought}
                onInput={(event) => {
                  setSought((event.target as HTMLInputElement).value);
                  setFoundAt(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    findStep(event.shiftKey ? -1 : 1);
                  } else if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    if (sought) {
                      setSought('');
                      setFoundAt(null);
                    } else {
                      if (paged) setFinding(false);
                      (area.current ?? box.current)?.focus();
                    }
                  }
                }}
              />
              {sought && (
                <span class="mg-code-found" role="status">
                  {matchesSaid(matches.length, foundAt)}
                </span>
              )}
            </span>
          )}
          {find && <IconButton label="The match before" icon="up" keys="Shift+Enter" onPress={() => findStep(-1)} />}
          {find && <IconButton label="The next match" icon="down" keys="Enter" onPress={() => findStep(1)} />}
          {!paged && <span class="mg-code-where">
            {lines.rows.length.toLocaleString('en-GB')} {lines.rows.length === 1 ? 'line' : 'lines'}
            {title ? ` · ${title}` : ''}
          </span>}
        </div>
      )}
      <div class="mg-code-box" ref={box} tabIndex={editable ? -1 : 0} role={editable ? undefined : 'document'} aria-label={editable ? undefined : label} onKeyDown={onBoxKey} style={{ maxHeight: tall ?? (paged ? undefined : '420px') }}>
        <div class="mg-code-space" style={{ height: `${lines.rows.length * row + 2 * pad}px`, width: `calc(${longest}ch + var(--mg-code-gutter) + 24px)` }}>
          {visible.map((tokens, k) => {
            const at = sight.first + k;
            const start = starts[at] ?? 0;
            const end = at + 1 < starts.length ? starts[at + 1]! - 1 : text.length;
            const marks = sought ? matchesOnLine(matches, start, end) : [];
            const now = foundAt !== null && matches[foundAt]![0] >= start && matches[foundAt]![0] <= end;
            const wrong = marked.get(at + 1) ?? [];
            const worst = wrong.length ? worstOf(wrong) : undefined;
            const own = lineMarks.find((one) => one.line === at + 1);
            return (
              <div key={at} class={`mg-code-line${now ? ' is-found' : ''}`} data-problem={worst} data-marked={own ? '' : undefined} style={{ ...(own ? { '--mg-code-mark': own.tone ? `var(--mg-cat-${((own.tone + 7) % 8) + 1})` : 'var(--mg-accent)' } : {}), top: `${pad + at * row}px`, height: `${row}px`, lineHeight: `${row}px` }}>
                <span class="mg-code-num" aria-hidden="true">
                  {at + 1}
                </span>
                <span class="mg-code-text" aria-hidden={language && editable ? true : undefined}>
                  <Line tokens={tokens} marks={marks} />
                </span>
                {wrong.map((one, n) => {
                  const words = text.slice(start, end);
                  const [a, b] = problemSpan(words, one).map((at) => columnOf(words, at)) as [number, number];
                  return <span key={`wrong-${n}`} class="mg-code-under" data-kind={one.kind ?? 'error'} aria-hidden="true" style={{ left: `calc(var(--mg-code-gutter) + ${a}ch)`, width: `${b - a}ch` }} />;
                })}
              </div>
            );
          })}
          {help.ruler}
          {editable && <textarea {...help.events} ref={area} class="mg-code-area" aria-label={label} aria-invalid={problems.some((one) => (one.kind ?? 'error') === 'error') || undefined} aria-describedby={problems.length ? list.current : undefined} spellcheck={false} autocomplete="off" autocapitalize="off" wrap="off" defaultValue={text} onInput={typed} onKeyDown={onAreaKey} style={{ top: `${pad}px`, height: `${lines.rows.length * row}px`, lineHeight: `${row}px` }} />}
        </div>
      </div>
      {help.help}
      {lineMarks.length > 0 && (
        <p class="mg-code-marks" role="status">
          {lineMarks.map((one) => `${one.says}: line ${one.line}.`).join(' ')}
        </p>
      )}
      {problems.length > 0 && (
        <ul class="mg-code-problems" id={list.current} aria-label={`What is wrong in ${label}`}>
          {problems.map((one) => (
            <li key={`${one.line}:${one.from ?? ''}:${one.says}`}>
              <button type="button" class="mg-code-problem" data-kind={one.kind ?? 'error'} onClick={() => goTo(one)}>
                <span class="mg-code-problem-line">Line {one.line}</span>
                <span>{one.says}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

let listed = 0;
/** What a line is marked as, of all that is said of it. */
const worstOf = (problems: readonly CodeProblem[]) => (['error', 'warn', 'note'] as const).find((kind) => problems.some((one) => (one.kind ?? 'error') === kind));
