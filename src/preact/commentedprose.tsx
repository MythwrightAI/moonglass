// Comments in the margin of a page the app draws (gap 101), as Mythwright's pages have them: the words commented on
// marked where the page is drawn (a `Prose`, or anything of words), a thread for each beside them in the margin, as
// near its words as it can be. The words are found again by their quote, the words either side and the headings over
// them (`core/quoted.ts`), never by a place in the text, since other programs write the page; a thread whose words are
// gone stands under the rest. The marks are the browser's highlights, which change nothing of what the app drew (boxes
// under the words where a browser has none). Choosing words offers Comment, as Ctrl+Alt+M does.
//
//   <CommentedProse source={comments} label="Guide" people={people} me="Ada"><Prose source={markdown} /></CommentedProse>
//   <CommentedProse layout="list" …>   in a narrow place: the threads listed after the words, the one opened held at the foot
//   <CommentedProse layout="under" …>  in a narrow place: a folded line per thread under its words, opened there (0234)
//   <CommentedProse ownComment={false} onReady={(begin) => (beginComment = begin)} …>   the app's own Comment begins one
//   <CommentedProse onOpens={(open) => (openThread = open)} …>   the app's own list opens a thread by its id

import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ask } from '../core/cells.ts';
import { markOwnWords } from '../core/ownwords.ts';
import type { Anchor, Thread } from '../core/comments.ts';
import { filesRefused, marginTops } from '../core/comments.ts';
import type { QuoteFound, TextBlock } from '../core/quoted.ts';
import { headingsAfter, quoteAnchorOf, quoteFound } from '../core/quoted.ts';
import type { CommentedTextProps } from './comments.tsx';
import { useWriting } from './commentdrafts.tsx';
import { CommentMargin, Discussion, NewThread, outgoingSaid, standLoose, Unfolded, useOpened } from './comments.tsx';
import { useStill } from './commentedstill.ts';
import { placeFor, Standing, Under, useCaret } from './commentedunder.tsx';
import { PlacesContext } from './proseplaces.tsx';
import { useHeard } from './workbench.tsx';

export interface CommentedProseProps extends Omit<CommentedTextProps, 'text'> {
  /** The page as the app draws it. */
  children: ComponentChildren;
  /**
   * `list` (gap 183): for a narrow place, the threads listed after the words, a line each of its quote and how many
   * comments it has (Mythwright's article in a drawer), and the one opened held at the foot with the words in sight.
   *
   * `under` (decision 0234): for a narrow place, a folded line per thread under the block or list item its words are in,
   * the thread opened there. Words a `Prose` did not draw have their lines after the page.
   */
  layout?: 'margin' | 'list' | 'under';
  /** The list's heading in the list layout: "Comments on this page" by default. */
  listHeading?: string;
  /**
   * Handed, once, what begins a new thread on the words chosen in the page (moonglass-91, gap 250), as its own Comment
   * and Ctrl+Alt+M do: for an app's own Comment (a bar's, a row's). It answers whether one was begun: none where no
   * words of the page are chosen.
   */
  onReady?: (begin: () => boolean) => void;
  /** Its own Comment beside words chosen; `false` where the app offers one of its own (Ctrl+Alt+M still begins one). */
  ownComment?: boolean;
}

/** What holds a block of words: the nearest of these round a word. */
const BLOCKS = 'p,h1,h2,h3,h4,h5,h6,li,pre,td,th,dt,dd,figcaption,summary,caption';
/** What is drawn on a page but is none of its words: a block of code's head and Copy, a heading's anchor. */
const NOT_WORDS = 'button,[aria-hidden="true"],.mg-prose-code-head,.mg-prose-anchor,.mg-prose-place';
/** The place among a page's words that `node` is in, where it is in one. */
const placeRound = (node: Node | EventTarget | null) => (node instanceof Element ? node : (node as Node | null)?.parentElement)?.closest('.mg-prose-place') ?? null;

/** A page read as blocks of words, with where each character of each is in what was drawn. */
interface Read {
  blocks: TextBlock[];
  at: { node: Text; offset: number }[][];
}

/** The words of `root` as blocks: space run together, none at either end, each block with the headings over it. */
export function readBlocks(root: HTMLElement): Read {
  const blocks: TextBlock[] = [];
  const at: Read['at'] = [];
  let over: { level: number; text: string }[] = [];
  let holder: Element | null = null;
  let text: string[] = [];
  let where: Read['at'][number] = [];
  const done = () => {
    while (text.at(-1) === ' ') (text.pop(), where.pop());
    if (text.length && holder) {
      const words = text.join('');
      const level = /^H([1-6])$/.exec(holder.tagName);
      if (level) {
        blocks.push({ text: words, under: over.filter((one) => one.level < Number(level[1])).map((one) => one.text) });
        over = headingsAfter(over, Number(level[1]), words);
      } else blocks.push({ text: words, under: over.map((one) => one.text) });
      at.push(where);
    }
    text = [];
    where = [];
  };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const parent = node.parentElement;
    if (!parent || parent.closest(NOT_WORDS)) continue;
    const block = parent.closest(BLOCKS);
    const inside = block && root.contains(block) ? block : root;
    if (inside !== holder) {
      done();
      holder = inside;
    }
    const words = node.data;
    for (let offset = 0; offset < words.length; offset += 1) {
      const char = words[offset]!;
      if (/\s/.test(char)) {
        if (text.length === 0 || text.at(-1) === ' ') continue;
        text.push(' ');
      } else text.push(char);
      where.push({ node, offset });
    }
  }
  done();
  return { blocks, at };
}

/** The range of the page a quote was found at. */
function rangeAt(read: Read, found: QuoteFound): Range | null {
  const first = read.at[found.block]?.[found.from];
  const last = read.at[found.toBlock ?? found.block]?.[found.to - 1];
  if (!first || !last) return null;
  const range = document.createRange();
  range.setStart(first.node, first.offset);
  range.setEnd(last.node, last.offset + 1);
  return range;
}

/** Where the words of `range` are drawn, its text alone: what stands in a place among them has no box under it. */
function wordRects(range: Range, root: HTMLElement): DOMRect[] {
  const rects: DOMRect[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    if (!range.intersectsNode(node) || !node.data.trim() || placeRound(node)) continue;
    const part = document.createRange();
    part.setStart(node, node === range.startContainer ? range.startOffset : 0);
    part.setEnd(node, node === range.endContainer ? range.endOffset : node.length);
    rects.push(...part.getClientRects());
  }
  return rects;
}

/** The text node and offset a boundary of a choice stands at: in an element, the first words at or after it. */
function pointOf(container: Node, offset: number, root: HTMLElement): { node: Text; offset: number } | null {
  if (container.nodeType === Node.TEXT_NODE) return { node: container as Text, offset };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const child = container.childNodes[offset];
  if (child) {
    if (child.nodeType === Node.TEXT_NODE) return { node: child as Text, offset: 0 };
    walker.currentNode = child;
    const next = walker.nextNode() as Text | null;
    return next ? { node: next, offset: 0 } : null;
  }
  // After the element's last child: the words after it, or the very end of the last words in it.
  let last: Node = container;
  while (last.lastChild) last = last.lastChild;
  walker.currentNode = last;
  const next = walker.nextNode() as Text | null;
  if (next) return { node: next, offset: 0 };
  if (last.nodeType === Node.TEXT_NODE) return { node: last as Text, offset: (last as Text).length };
  walker.currentNode = last;
  const before = walker.previousNode() as Text | null;
  return before ? { node: before, offset: before.length } : null;
}

/** Whether the character `one` stands before the point (-1), at it (0) or after it (1). */
function against(one: { node: Text; offset: number }, point: { node: Text; offset: number }): number {
  if (one.node === point.node) return Math.sign(one.offset - point.offset);
  return one.node.compareDocumentPosition(point.node) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}

/** Where a point is among the blocks' characters: the first at or after it, or (`end`) just after the last before it. */
function charAt(read: Read, point: { node: Text; offset: number }, end: boolean): { block: number; index: number } | null {
  let last: { block: number; index: number } | null = null;
  for (let block = 0; block < read.at.length; block += 1) {
    const chars = read.at[block]!;
    for (let index = 0; index < chars.length; index += 1) {
      if (against(chars[index]!, point) >= 0) return end ? last : { block, index };
      last = { block, index: index + 1 };
    }
  }
  return end ? last : null;
}

/** The highlights every page with comments wears, by name; each part's ranges kept apart and put together. */
const painted = new Map<number, { all: Range[]; open: Range[] }>();
let parts = 0;
function paint(): void {
  const highlights = (globalThis.CSS as { highlights?: Map<string, unknown> } | undefined)?.highlights;
  const Made = (globalThis as { Highlight?: new (...ranges: Range[]) => unknown }).Highlight;
  if (!highlights || !Made) return;
  const all = [...painted.values()].flatMap((one) => one.all);
  const open = [...painted.values()].flatMap((one) => one.open);
  highlights.set('mg-commented', new Made(...all));
  highlights.set('mg-commented-open', new Made(...open));
}
const highlighting = () => typeof CSS !== 'undefined' && 'highlights' in CSS;

/**
 * Comments in the margin of a document or a page, drawn from Markdown or by the app, found again by their quote as
 * it changes.
 * @panel
 * @also review, annotate, feedback, notes in the margin, discussion on a page
 * @not comments on a page; it does not edit its words.
 */
export function CommentedProse({ source, label, people, offers, me, children, layout = 'margin', listHeading = 'Comments on this page', onReady, onOpens, ownComment = true, spellcheck, drafts }: CommentedProseProps) {
  useHeard((heard) => (source.listen ? source.listen(heard) : () => {}));
  const id = useMemo(() => (parts += 1), []);
  const body = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const margin = useRef<HTMLDivElement>(null);
  const writing = useWriting(drafts);
  const { chosen, drafting, outgoing, setChosen, setOutgoing } = writing;
  const [asking, setAsking] = useState<{ anchor: Anchor; end: Node; left: number; top: number } | null>(null);
  const [resolvedToo, setResolvedToo] = useState(false);
  const [read, setRead] = useState<Read>({ blocks: [], at: [] });
  const [laid, setLaid] = useState(0);
  const [boxes, setBoxes] = useState<{ id: string; left: number; top: number; width: number; height: number; open: boolean }[]>([]);
  const threads = source.threads();
  const placed = useMemo(() => threads.map((thread) => ({ thread, found: quoteFound(thread.anchor, read.blocks) })), [threads, read]);
  const shown = placed.filter((one) => one.found && (resolvedToo || !one.thread.resolved));
  const gone = placed.filter((one) => !one.found && read.blocks.length > 0 && (resolvedToo || !one.thread.resolved));
  const ranges = useRef(new Map<string, Range>());
  const root = useRef<HTMLDivElement>(null);
  const opened = (thread: Thread) => {
    if (thread.resolved) setResolvedToo(true);
    writing.putAway();
    setChosen(thread.id);
  };
  useOpened(threads, root, opened, (thread) => ranges.current.get(thread), onOpens);
  const under = layout === 'under';
  const places = useMemo(() => new Standing(), []);
  // Threads with no place among the words, under the page's end; and whether a new comment is one of them.
  const [loose, setLoose] = useState<string[]>([]);
  const caret = useCaret(root, under);
  const { press: pressLine, hold } = useStill(root, page, layout);
  /** A new comment just begun is brought into sight as its box is drawn. */
  const begun = useRef(false);

  // The page read again as it is drawn anew or changes, and laid out again as it is resized.
  useLayoutEffect(() => {
    const at = page.current;
    if (!at) return;
    const again = () => setRead(readBlocks(at));
    again();
    // What changes in a place is no word of the page: a letter of an answer has nothing read again.
    const changed = new MutationObserver((records) => records.every((one) => placeRound(one.target)) || again());
    changed.observe(at, { childList: true, subtree: true, characterData: true });
    // Under their words, threads change the page's height and nothing is to be laid again, but for boxes under words.
    let width = -1;
    const resized = new ResizeObserver(() => {
      if (under && highlighting() && at.clientWidth === width) return;
      width = at.clientWidth;
      setLaid((was) => was + 1);
    });
    resized.observe(at);
    return () => {
      changed.disconnect();
      resized.disconnect();
      painted.delete(id);
      paint();
    };
  }, []);

  // The words of each thread marked, and each thread beside its words: read where they are, then write every top once.
  useLayoutEffect(() => {
    const side = margin.current;
    const box = body.current;
    if (!box || !page.current) return;
    // The page as drawn now: where the words drawn anew differ from those read, read again and laid out then.
    const now = readBlocks(page.current);
    if (now.blocks.length !== read.blocks.length || now.blocks.some((one, at) => one.text !== read.blocks[at]!.text)) return setRead(now);
    const found = new Map<string, Range>();
    for (const one of shown) {
      const range = rangeAt(now, one.found!);
      if (range) found.set(one.thread.id, range);
    }
    let draftRange: Range | null = null;
    if (drafting) {
      const at = quoteFound(drafting, now.blocks);
      draftRange = at ? rangeAt(now, at) : null;
    }
    ranges.current = found;
    const open = [...found].filter(([thread]) => thread === chosen).map(([, range]) => range);
    painted.set(id, { all: [...found.values()], open: draftRange ? [...open, draftRange] : open });
    paint();
    const outer = box.getBoundingClientRect();
    if (!highlighting()) {
      const next = [...found, ...(draftRange ? [['new', draftRange] as [string, Range]] : [])].flatMap(([thread, range]) =>
        (under ? wordRects(range, page.current!) : [...range.getClientRects()]).map((rect) => ({ id: thread, left: rect.left - outer.left, top: rect.top - outer.top, width: rect.width, height: rect.height, open: thread === chosen || thread === 'new' })),
      );
      if (JSON.stringify(next) !== JSON.stringify(boxes)) setBoxes(next);
    }
    if (under) {
      // Each thread in the place of its last words, those of one place in the order of their words.
      const at = (one: QuoteFound) => [one.block, one.from] as const;
      const wanted = [...shown.map((one) => ({ id: one.thread.id, found: one.found!, range: found.get(one.thread.id) }))];
      const draft = drafting && quoteFound(drafting, now.blocks);
      if (drafting && draft) wanted.push({ id: 'new', found: draft, range: draftRange ?? undefined });
      wanted.sort((a, b) => at(a.found)[0] - at(b.found)[0] || at(a.found)[1] - at(b.found)[1]);
      const next = new Map<Element, string[]>();
      const without: string[] = [];
      for (const { id: thread, range } of wanted) {
        const place = range && placeFor(range.endContainer, page.current);
        if (!place) without.push(thread);
        else next.set(place, [...(next.get(place) ?? []), thread]);
      }
      if (drafting && !draft) without.push('new');
      places.set(next);
      if (without.join('\n') !== loose.join('\n')) setLoose(without);
      return;
    }
    // In the list layout the one thread shown is held at the foot, not laid beside its words.
    if (!side || layout === 'list') return;
    const top = side.getBoundingClientRect().top;
    const wanted: { id: string; y: number; height: number }[] = [];
    for (const card of side.querySelectorAll<HTMLElement>('[data-thread]')) {
      const thread = card.dataset.thread!;
      const range = thread === 'new' ? draftRange : found.get(thread);
      const first = range?.getClientRects()[0];
      if (first) wanted.push({ id: thread, y: first.top - top, height: card.offsetHeight });
    }
    const tops = marginTops(wanted, drafting ? 'new' : chosen);
    let lowest = 0;
    for (const card of side.querySelectorAll<HTMLElement>('[data-thread]')) {
      const at = tops.get(card.dataset.thread!);
      if (at === undefined) continue;
      card.style.top = `${at}px`;
      lowest = Math.max(lowest, at + card.offsetHeight);
    }
    side.style.minHeight = `${standLoose(side, tops, lowest)}px`;
  });
  void laid;

  /** The words chosen in the page, as what a comment on them is about, their last, and where Comment stands beside them. */
  const choice = (): { anchor: Anchor; end: Node; left: number; top: number } | null => {
    const at = page.current;
    const box = body.current;
    const chosenNow = getSelection();
    if (!at || !box || !chosenNow || chosenNow.rangeCount === 0 || chosenNow.isCollapsed) return null;
    const range = chosenNow.getRangeAt(0);
    if (!at.contains(range.startContainer) || !at.contains(range.endContainer)) return null;
    // Words chosen in a comment are no words of the page.
    const within = placeRound(range.startContainer);
    if (within && within === placeRound(range.endContainer)) return null;
    const now = readBlocks(at);
    const start = pointOf(range.startContainer, range.startOffset, at);
    const end = pointOf(range.endContainer, range.endOffset, at);
    const from = start && charAt(now, start, false);
    const to = end && charAt(now, end, true);
    const anchor = from && to ? quoteAnchorOf(now.blocks, from.block, from.index, to.block, to.index) : null;
    if (!anchor) return null;
    const rects = range.getClientRects();
    const last = rects[rects.length - 1];
    const outer = box.getBoundingClientRect();
    return { anchor, end: now.at[to!.block]![to!.index - 1]!.node, left:last ? Math.min(outer.width - 90, last.right - outer.left + 6) : 0, top: last ? last.top - outer.top - 2 : 0 };
  };
  const lookAtChoice = () => setAsking(choice());
  const begin = (): boolean => {
    const on = choice() ?? asking;
    if (!on) return false;
    // The words it is about stay where they are while its box comes in and an open thread folds (moonglass-444).
    const words = under ? on.end.parentElement?.closest('p,li,h1,h2,h3,h4,h5,h6,pre,table') : null;
    if (words?.isConnected) hold(words);
    setAsking(null);
    setChosen(null);
    begun.current = true;
    writing.begin(on.anchor);
    return true;
  };
  // The app's handle calls the begin of the latest drawing, whose words chosen and offer are now's.
  const latest = useRef(begin);
  latest.current = begin;
  useLayoutEffect(() => onReady?.(() => latest.current()), []);
  const send = async (thread: string | null, said: string, files: readonly File[]): Promise<string | void> => {
    const key = thread ?? 'new';
    const mine = outgoingSaid(me, said, files);
    setOutgoing((was) => ({ ...was, [key]: [...(was[key] ?? []), mine] }));
    const answer = await ask(() => (thread ? source.reply(thread, said, files) : source.start(drafting!, said, files)));
    setOutgoing((was) => ({ ...was, [key]: (was[key] ?? []).filter((one) => one !== mine) }));
    if (!answer.ok) return answer.why!;
  };
  const onKey = (event: KeyboardEvent) => {
    // The threads under their words hear their own keys.
    if (placeRound(event.target)) return;
    if (event.key.toLowerCase() === 'm' && event.altKey && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      begin();
    } else if (event.key === 'Escape' && (asking || chosen)) {
      const line = under && chosen ? root.current?.querySelector(`[data-under="${CSS.escape(chosen)}"] > .mg-commented-folded`) : null;
      if (line) pressLine(line);
      setAsking(null);
      setChosen(null);
    } else if (event.shiftKey || event.key.startsWith('Arrow')) requestAnimationFrame(lookAtChoice);
  };
  // A press on marked words, choosing nothing, opens their thread.
  const pressed = (event: MouseEvent) => {
    if (!getSelection()?.isCollapsed || placeRound(event.target)) return;
    for (const [thread, range] of ranges.current) {
      if ([...range.getClientRects()].some((rect) => event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom)) {
        // The words pressed stay where they are, though a thread open over them folds.
        if (under) hold(event.target as Element);
        return setChosen(thread);
      }
    }
  };

  const held = layout === 'list' ? [...shown, ...gone].find((one) => one.thread.id === chosen)?.thread ?? null : null;
  const resolve = (thread: Thread) => ask(() => source.resolve(thread.id, !thread.resolved));
  const margins = (
    <CommentMargin
      spellcheck={spellcheck}
      label={label}
      margin={margin}
      shown={layout === 'list' ? (held ? [held] : []) : shown.map((one) => one.thread)}
      gone={layout === 'list' ? [] : gone.map((one) => one.thread)}
      drafting={drafting}
      drafts={writing.drafts}
      onCancel={writing.cancel}
      onStarted={writing.started}
      chosen={chosen}
      onChoose={setChosen}
      outgoing={outgoing}
      people={people}
      offers={offers}
      resolvedToo={resolvedToo}
      onResolvedToo={setResolvedToo}
      send={send}
      noFiles={filesRefused(source)}
      resolve={resolve}
    />
  );
  const listed = [...shown, ...gone];
  // A box's keyboard is remembered only while its thread is open: opened again later, it is not taken unasked.
  if (caret.current && caret.current.id !== 'new' && caret.current.id !== chosen) caret.current = null;
  // So are the earlier comments of a thread that was unfolded, which one folded and opened again has put away.
  const unfolded = useRef<string | null>(null);
  if (unfolded.current !== chosen) unfolded.current = null;
  const press = (thread: string) => (line: HTMLElement) => {
    // A line out of sight, folded by a key from far down its thread, is brought to the edge first.
    pressLine(line);
    setChosen(chosen === thread ? null : thread);
  };
  const shownOnce = (one: HTMLElement) => {
    if (!begun.current) return;
    begun.current = false;
    requestAnimationFrame(() => one.scrollIntoView({ block: 'nearest' }));
  };
  /** A thread, or the new comment being written, as it stands under its words or at the end. */
  const stood = (thread: string) => {
    if (thread === 'new') {
      if (!drafting) return null;
      return (
        <Under key="new" id="new" thread={null} me={me} open caret={caret} onPress={() => {}} onShown={shownOnce}>
          <NewThread drafting={drafting} drafts={writing.drafts} outgoing={outgoing.new} people={people} offers={offers} noFiles={filesRefused(source)} spellcheck={spellcheck} send={send} onCancel={writing.cancel} onStarted={writing.started} />
        </Under>
      );
    }
    const one = listed.find((each) => each.thread.id === thread);
    if (!one) return null;
    return (
      <Under key={thread} id={thread} thread={one.thread} me={me} open={chosen === thread} caret={caret} onPress={press(thread)}>
        <Unfolded.Provider value={unfolded}>
          <Discussion drafts={writing.drafts} thread={one.thread} people={people} offers={offers} open outgoing={outgoing[thread] ?? []} onOpen={() => {}} noFiles={filesRefused(source)} spellcheck={spellcheck} onReply={(said, files) => send(thread, said, files)} onResolve={() => resolve(one.thread)} still={!one.found} />
        </Unfolded.Provider>
      </Under>
    );
  };
  places.draw = stood;
  const lost = gone.map((one) => one.thread.id);
  const resolved = threads.some((one) => one.resolved);
  return (
    <div ref={root} class={`mg-commented mg-commented-prose${layout === 'list' ? ' is-list' : ''}${under ? ' is-under' : ''}`}>
      <div ref={body} class="mg-commented-body">
        {boxes.map((one, at) => (
          <span key={`${one.id}-${at}`} class={`mg-commented-box${one.open ? ' mg-commented-lit' : ''}`} data-threads={one.id} style={{ left: `${one.left}px`, top: `${one.top}px`, width: `${one.width}px`, height: `${one.height}px` }} />
        ))}
        <div
          ref={page}
          class="mg-commented-page"
          tabIndex={0}
          role="document"
          aria-label={`${label}: choose words and press Ctrl+Alt+M to comment`}
          onMouseUp={() => requestAnimationFrame(lookAtChoice)}
          onKeyUp={onKey}
          onKeyDown={(event) => {
            // In a comment opened under its words, that comment; else the document, without the comments among its words.
            const thread = (event.target as Element).closest('[data-under]')?.querySelector('.mg-commented-opened');
            if (markOwnWords(event, thread ?? event.currentTarget)) return;
            if (event.key.toLowerCase() === 'm' && event.altKey && (event.ctrlKey || event.metaKey)) event.preventDefault();
          }}
          onClick={pressed}
        >
          {under ? <PlacesContext.Provider value={places}>{children}</PlacesContext.Provider> : children}
        </div>
        {asking && ownComment && (
          <button type="button" class="mg-commented-ask" onMouseDown={(event) => event.preventDefault()} onClick={begin} style={{ left: `${asking.left}px`, top: `${asking.top}px` }}>
            Comment
          </button>
        )}
      </div>
      {under ? (
        (loose.length > 0 || lost.length > 0 || resolved) && (
          <div class="mg-commented-end">
            {loose.filter((one) => !lost.includes(one)).map(stood)}
            {lost.length > 0 && (
              <section class="mg-commented-gone" aria-label="On words since changed">
                <p>On words since changed</p>
                {lost.map(stood)}
              </section>
            )}
            {resolved && (
              <label class="mg-commented-resolved">
                <input type="checkbox" checked={resolvedToo} onChange={(event) => setResolvedToo(event.currentTarget.checked)} /> Show resolved
              </label>
            )}
          </div>
        )
      ) : layout === 'list' ? (
        <>
          {listed.length > 0 && (
            <section class="mg-commented-list" aria-label={listHeading}>
              <h3 class="mg-commented-list-head">{listHeading}</h3>
              <ul>
                {listed.map(({ thread }) => (
                  <li key={thread.id}>
                    <button type="button" class="mg-commented-line" data-line={thread.id} data-lost={lost.includes(thread.id) ? '' : undefined} aria-pressed={chosen === thread.id} onClick={() => setChosen(chosen === thread.id ? null : thread.id)}>
                      <q>{thread.anchor.quote}</q>
                      <span class="mg-commented-count">{thread.said.length === 1 ? '1 comment' : `${thread.said.length} comments`}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {(held || drafting) && <div class="mg-commented-held">{margins}</div>}
        </>
      ) : (
        margins
      )}
    </div>
  );
}
