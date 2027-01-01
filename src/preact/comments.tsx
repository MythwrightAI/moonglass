// Comments on a text in Preact (decision 0037): the text with the words commented on marked, and a margin beside it of
// the threads on them, each as near its words as it can be and none covering another. Choosing words (by the pointer
// or Shift and the arrows) offers Comment, as does Ctrl+Alt+M; a thread opened shows its comments (folded past three),
// a reply with `@` offers of the people the page knows, and Resolve. What is sent is drawn at once, faint, until the
// source answers; refused, the words go back to the field with the sentence. The rules are `src/core/comments.ts`.
//
//   <CommentedText text={spec} source={comments} label="Spec" people={people} offers={offers} me="Ada" />

import type { RefObject } from 'preact';
import { createContext } from 'preact';
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Anchor, CommentDrafts, CommentSource, Said, Thread } from '../core/comments.ts';
import { anchorNow, anchorOf, filesRefused, folded, foldSaid, marginTops, mentionsIn, stretchesOf } from '../core/comments.ts';
import { ask } from '../core/cells.ts';
import { markOwnWords } from '../core/ownwords.ts';
import type { Offer } from '../core/compose.ts';
import { Attachments } from './attachments.tsx';
import { DraftedComposer, useWriting } from './commentdrafts.tsx';
import { useStillText } from './commentedstill.ts';
import { Composer, Sending } from './composer.tsx';
import { motionNow } from './presence.tsx';
import { useHeard } from './workbench.tsx';

export interface CommentedTextProps {
  text: string;
  source: CommentSource;
  label: string;
  /** The names that may be mentioned with `@`. */
  people: readonly string[];
  /** What is offered after `@` (and `/`) in a comment's field. */
  offers?: (ask: { trigger: string; query: string }) => readonly Offer[];
  /** Who is writing: the name drawn on what they send while it is on its way. */
  me: string;
  /** Handed, once, what opens a thread by its id, for an app's own list of them (moonglass-148). */
  onOpens?: (open: OpenThread) => void;
  /**
   * Where words half written are kept, and which thread was open (moonglass-438): one for each text, held by the app
   * (`commentDrafts()`), and they are there again when this is drawn again. Left out, they last as long as it is drawn.
   */
  drafts?: CommentDrafts;
  /** The browser's own spell check in the comments' boxes; off until an app asks for it. */
  spellcheck?: boolean;
}

/**
 * Opens a thread by its id: its words lit and brought into view with it, shown though it is resolved; `focus` gives its
 * reply the keyboard. False where there is no such thread.
 */
export type OpenThread = (thread: string, options?: { focus?: boolean }) => boolean;

/** Whether things move at once: motion off, or the flat tier. */
const still = () => {
  const now = motionNow();
  return now.calm || now.tier === 'flat';
};

/** A thread asked for by its id, brought into view once it is drawn open. */
export function useOpened(threads: readonly Thread[], root: RefObject<HTMLElement | null>, show: (thread: Thread) => void, words: (thread: string) => Element | Range | null | undefined, onOpens: CommentedTextProps['onOpens']): void {
  const [asked, setAsked] = useState<{ thread: string; focus: boolean } | null>(null);
  const open: OpenThread = (thread, options) => {
    const one = threads.find((each) => each.id === thread);
    if (!one) return false;
    show(one);
    setAsked({ thread, focus: Boolean(options?.focus) });
    return true;
  };
  const latest = useRef(open);
  latest.current = open;
  useLayoutEffect(() => onOpens?.((thread, options) => latest.current(thread, options)), []);
  useEffect(() => {
    if (!asked) return;
    // A thread under its words is drawn a moment after it is chosen, so it is looked for over a few frames.
    let frames = 10;
    let frame = 0;
    const bring = () => {
      const card = root.current?.querySelector<HTMLElement>(`.mg-thread-chosen[data-thread-id="${CSS.escape(asked.thread)}"]`);
      if (!card) {
        if ((frames -= 1) > 0) frame = requestAnimationFrame(bring);
        return;
      }
      const at = words(asked.thread);
      const behavior: ScrollBehavior = still() ? 'instant' : 'smooth';
      // The words first, the thread with them: each is moved only as far as it is out of view.
      (at instanceof Range ? at.startContainer.parentElement : at)?.scrollIntoView({ block: 'nearest', behavior });
      card.scrollIntoView({ block: 'nearest', behavior });
      if (asked.focus) card.querySelector<HTMLElement>('textarea')?.focus({ preventScroll: true });
      setAsked(null);
    };
    bring();
    return () => cancelAnimationFrame(frame);
  }, [asked]);
}

/** Where the words chosen in `root` start and end, counted in its text; null where nothing in it is chosen. */
function chosenIn(root: HTMLElement): { start: number; end: number } | null {
  const chosen = getSelection();
  if (!chosen || chosen.rangeCount === 0 || chosen.isCollapsed) return null;
  const range = chosen.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return null;
  const offset = (node: Node, at: number) => {
    const before = document.createRange();
    before.setStart(root, 0);
    before.setEnd(node, at);
    return before.toString().length;
  };
  return { start: offset(range.startContainer, range.startOffset), end: offset(range.endContainer, range.endOffset) };
}

/**
 * Comments in the margin of a plain text: words are chosen, commented on, answered and resolved. What is read stays
 * where it is on the screen as a new version of the text comes in.
 * @panel
 * @also review, annotate, feedback, notes in the margin
 */
export function CommentedText({ text, source, label, people, offers, me, onOpens, spellcheck, drafts }: CommentedTextProps) {
  useHeard((heard) => (source.listen ? source.listen(heard) : () => {}));
  const words = useRef<HTMLDivElement>(null);
  const margin = useRef<HTMLDivElement>(null);
  const writing = useWriting(drafts);
  const { chosen, drafting, outgoing, setChosen, setOutgoing } = writing;
  const [asking, setAsking] = useState<Anchor | null>(null);
  const [resolvedToo, setResolvedToo] = useState(false);
  // A new comment's words as they are in the text now: none where they are gone.
  const draftAt = drafting && anchorNow(text, drafting);
  const threads = source.threads();
  const placed = useMemo(() => threads.map((one) => ({ thread: one, anchor: anchorNow(text, one.anchor) })), [threads, text]);
  const shown = placed.filter((one) => one.anchor && (resolvedToo || !one.thread.resolved));
  const gone = placed.filter((one) => !one.anchor && (resolvedToo || !one.thread.resolved));
  const marks = [...shown.map((one) => ({ id: one.thread.id, anchor: one.anchor! })), ...(draftAt ? [{ id: 'new', anchor: draftAt }] : [])];
  const stretches = stretchesOf(text, marks);
  const root = useRef<HTMLDivElement>(null);
  const opened = (thread: Thread) => {
    if (thread.resolved) setResolvedToo(true);
    writing.putAway();
    setChosen(thread.id);
  };
  useOpened(threads, root, opened, (thread) => words.current?.querySelector(`[data-threads~="${CSS.escape(thread)}"]`), onOpens);

  // Each thread beside its words: read where the words and the threads are, then write every top once.
  useLayoutEffect(() => {
    const box = words.current!;
    const side = margin.current!;
    // Measured from the top of the threads' own box, beside the text.
    const top = side.getBoundingClientRect().top;
    const wanted: { id: string; y: number; height: number }[] = [];
    for (const card of side.querySelectorAll<HTMLElement>('[data-thread]')) {
      const id = card.dataset.thread!;
      const mark = box.querySelector<HTMLElement>(`[data-threads~="${CSS.escape(id)}"]`);
      if (mark) wanted.push({ id, y: mark.getBoundingClientRect().top - top, height: card.offsetHeight });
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
  useStillText(root, words, text);

  // Words chosen in the text offer Comment beside them.
  const lookAtChoice = () => {
    const at = chosenIn(words.current!);
    setAsking(at ? anchorOf(text, at.start, at.end) : null);
  };
  const begin = () => {
    const at = chosenIn(words.current!);
    const anchor = at ? anchorOf(text, at.start, at.end) : asking;
    if (!anchor) return;
    setAsking(null);
    setChosen(null);
    writing.begin(anchor);
  };
  const send = async (thread: string | null, said: string, files: readonly File[]): Promise<string | void> => {
    const key = thread ?? 'new';
    const mine = outgoingSaid(me, said, files);
    setOutgoing((was) => ({ ...was, [key]: [...(was[key] ?? []), mine] }));
    const answer = await ask(() => (thread ? source.reply(thread, said, files) : source.start(draftAt ?? drafting!, said, files)));
    setOutgoing((was) => ({ ...was, [key]: (was[key] ?? []).filter((one) => one !== mine) }));
    if (!answer.ok) return answer.why!;
  };

  const onTextKey = (event: KeyboardEvent) => {
    if (event.key.toLowerCase() === 'm' && event.altKey && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      begin();
    } else if (event.key === 'Escape' && (asking || chosen)) {
      setAsking(null);
      setChosen(null);
    } else if (event.shiftKey || event.key.startsWith('Arrow')) requestAnimationFrame(lookAtChoice);
  };
  const markClicked = (event: MouseEvent) => {
    const ids = (event.target as HTMLElement).closest<HTMLElement>('[data-threads]')?.dataset.threads?.split(' ').filter((one) => one !== 'new');
    if (ids?.length && getSelection()?.isCollapsed) setChosen(ids[0]!);
  };

  return (
    <div ref={root} class="mg-commented">
      <div class="mg-commented-body">
        <div
          ref={words}
          class="mg-commented-text"
          tabIndex={0}
          role="document"
          aria-label={`${label}: choose words and press Ctrl+Alt+M to comment`}
          onMouseUp={() => requestAnimationFrame(lookAtChoice)}
          onKeyUp={onTextKey}
          onKeyDown={(event) => {
            if (markOwnWords(event, event.currentTarget)) return;
            if (event.key.toLowerCase() === 'm' && event.altKey && (event.ctrlKey || event.metaKey)) event.preventDefault();
          }}
          onClick={markClicked}
        >
          {stretches.map((one) => {
            const ids = one.threads.join(' ');
            if (!one.threads.length) return one.text;
            const lit = one.threads.includes(chosen ?? '') || one.threads.includes('new');
            return (
              <mark key={one.start} class={`mg-commented-mark${lit ? ' mg-commented-lit' : ''}`} data-threads={ids}>
                {one.text}
              </mark>
            );
          })}
        </div>
        {asking && (
          <button type="button" class="mg-commented-ask" onMouseDown={(event) => event.preventDefault()} onClick={begin} style={askAt(words.current)}>
            Comment
          </button>
        )}
      </div>
      <CommentMargin
        spellcheck={spellcheck}
        label={label}
        margin={margin}
        shown={shown.map((one) => one.thread)}
        gone={gone.map((one) => one.thread)}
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
        resolve={(thread) => ask(() => source.resolve(thread.id, !thread.resolved))}
      />
    </div>
  );
}

export interface CommentMarginProps {
  label: string;
  /** Where the threads stand: the part places each beside its words. */
  margin: RefObject<HTMLDivElement | null>;
  shown: readonly Thread[];
  /** Threads whose words are no longer there, under the rest. */
  gone: readonly Thread[];
  /** A new thread being written, on these words. */
  drafting: Anchor | null;
  onCancel: () => void;
  /** Told a new comment is taken and nothing written in its box since (moonglass-389): the draft may be put away. */
  onStarted?: (drafting: Anchor) => void;
  chosen: string | null;
  onChoose: (thread: string) => void;
  outgoing: Record<string, Said[]>;
  people: readonly string[];
  offers?: CommentedTextProps['offers'];
  resolvedToo: boolean;
  onResolvedToo: (on: boolean) => void;
  send: (thread: string | null, said: string, files: readonly File[]) => Promise<string | void>;
  /** What files are refused with, where the source takes none. */
  noFiles?: string;
  resolve: (thread: Thread) => void;
  spellcheck?: boolean;
  /** Where what is half written is kept; left out, each box forgets it as it goes. */
  drafts?: CommentDrafts;
}

/**
 * The margin of threads beside words: how many, Show resolved, a new one being written, each thread, and those on
 * words since changed.
 * @also thread, notes, discussion, feedback
 */
export function CommentMargin({ label, margin, shown, gone, drafting, onCancel, onStarted, chosen, onChoose, outgoing, people, offers, resolvedToo, onResolvedToo, send, noFiles, resolve, spellcheck, drafts }: CommentMarginProps) {
  return (
    <aside class="mg-commented-margin" aria-label={`${label}: comments`}>
      <div class="mg-commented-margin-head">
        <span>
          {shown.length} {shown.length === 1 ? 'thread' : 'threads'}
        </span>
        <label class="mg-commented-resolved">
          <input type="checkbox" checked={resolvedToo} onChange={(event) => onResolvedToo(event.currentTarget.checked)} /> Show resolved
        </label>
      </div>
      <div ref={margin} class="mg-commented-threads">
        {drafting && <NewThread drafting={drafting} drafts={drafts} outgoing={outgoing.new} people={people} offers={offers} noFiles={noFiles} spellcheck={spellcheck} send={send} onCancel={onCancel} onStarted={onStarted} />}
        {shown.map((thread) => (
          <Discussion key={thread.id} drafts={drafts} thread={thread} people={people} offers={offers} open={chosen === thread.id} outgoing={outgoing[thread.id] ?? []} onOpen={() => onChoose(thread.id)} noFiles={noFiles} spellcheck={spellcheck} onReply={(said, files) => send(thread.id, said, files)} onResolve={() => resolve(thread)} />
        ))}
      </div>
      {gone.length > 0 && (
        <div class="mg-commented-gone">
          <p>On words since changed</p>
          {gone.map((thread) => (
            <Discussion key={thread.id} drafts={drafts} thread={thread} people={people} offers={offers} open={chosen === thread.id} outgoing={outgoing[thread.id] ?? []} onOpen={() => onChoose(thread.id)} noFiles={noFiles} spellcheck={spellcheck} onReply={(said, files) => send(thread.id, said, files)} onResolve={() => resolve(thread)} still />
          ))}
        </div>
      )}
    </aside>
  );
}

/**
 * A new comment being written on `drafting`'s words: its quote, what is on its way, a box and Cancel.
 * @helper
 */
export function NewThread({ drafting, drafts, outgoing = [], people, offers, noFiles, spellcheck, send, onCancel, onStarted }: Pick<CommentMarginProps, 'drafts' | 'people' | 'offers' | 'noFiles' | 'spellcheck' | 'send' | 'onCancel' | 'onStarted'> & { drafting: Anchor; outgoing?: readonly Said[] }) {
  const box = { clearAtOnce: true, spellcheck, label: 'Your comment', placeholder: 'Comment, @ to mention', offers, noFiles, onTaken: (left: boolean) => !left && onStarted?.(drafting) };
  return (
    <div class="mg-thread mg-thread-chosen" data-thread="new" role="group" aria-label={`A new comment on “${drafting.quote}”`}>
      <p class="mg-thread-quote">{drafting.quote}</p>
      {outgoing.map((one) => (
        <Sending key={one.id} state="sending">
          <SaidLine said={one} people={people} />
        </Sending>
      ))}
      {drafts ? <DraftedComposer {...box} drafts={drafts} of={null} anchor={drafting} send={(said, files) => send(null, said, files)} /> : <Composer {...box} onSend={(sent) => send(null, sent.text, sent.files)} />}
      <button type="button" class="mg-thread-quiet" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}

/**
 * A new comment whose words are not found stands under those placed beside theirs. Answers how low the threads reach.
 */
export function standLoose(side: HTMLElement, tops: ReadonlyMap<string, number>, lowest: number): number {
  const loose = side.querySelector<HTMLElement>('[data-thread="new"]');
  if (!loose || tops.has('new')) return lowest;
  const at = lowest && lowest + 8;
  loose.style.top = `${at}px`;
  return at + loose.offsetHeight;
}

/** Where Comment stands: beside the end of the words chosen, inside the text's box. */
function askAt(box: HTMLElement | null): Record<string, string> {
  const chosen = getSelection();
  if (!box || !chosen || chosen.rangeCount === 0) return {};
  const rects = chosen.getRangeAt(0).getClientRects();
  const last = rects[rects.length - 1];
  const outer = box.getBoundingClientRect();
  if (!last) return {};
  return { left: `${Math.min(outer.width - 90, last.right - outer.left + 6)}px`, top: `${last.top - outer.top - 2}px` };
}

/** What was just sent, drawn faint until the source answers: its words, and its files by name. */
export const outgoingSaid = (who: string, text: string, files: readonly File[]): Said => ({ id: `out-${Date.now()}`, who, text, sending: true, ...(files.length ? { files: files.map((file) => ({ name: file.name, type: file.type, size: file.size, file })) } : {}) });

/**
 * One comment: who, when, and its words with mentions drawn as such.
 * @helper
 * @also a comment
 */
export function SaidLine({ said, people }: { said: Said; people: readonly string[] }) {
  return (
    <div class="mg-said">
      <div class="mg-said-head">
        <span class="mg-said-who">{said.who}</span>
        {said.at && <span class="mg-said-at">{said.at}</span>}
      </div>
      {said.text && <p class="mg-said-text">{mentionsIn(said.text, people).map((one, i) => ('mention' in one ? <span key={i} class="mg-mention">@{one.mention}</span> : one.text))}</p>}
      {said.files && said.files.length > 0 && <Attachments items={said.files} label={`Files with what ${said.who} said`} look="message" />}
    </div>
  );
}

export interface DiscussionProps {
  thread: Thread;
  people: readonly string[];
  offers?: CommentedTextProps['offers'];
  /** Open: its reply field and Resolve shown, and it stands at its words. */
  open: boolean;
  /** What was sent on it and not yet answered, drawn faint. */
  outgoing?: readonly Said[];
  onOpen: () => void;
  /** Sends a reply: nothing, or the sentence it was refused with. */
  onReply: (text: string, files: readonly File[]) => Promise<string | void> | string | void;
  /** What files are refused with, where a reply takes none. */
  noFiles?: string;
  spellcheck?: boolean;
  onResolve: () => void;
  /** Its words are gone from the text. */
  still?: boolean;
  /** Where what is half written in its reply is kept; left out, the box forgets it as it goes. */
  drafts?: CommentDrafts;
}

/** Which thread's earlier comments are shown, kept by a part whose threads are drawn anew as their words move. */
export const Unfolded = createContext<{ current: string | null } | null>(null);

/**
 * A thread in the margin: its words, its comments folded past three, and, open, a reply and Resolve.
 * @also comment thread, conversation, feedback
 */
export function Discussion({ thread, people, offers, open, outgoing = [], onOpen, onReply, noFiles, onResolve, still = false, spellcheck, drafts }: DiscussionProps) {
  const kept = useContext(Unfolded);
  const [unfolded, setUnfolded] = useState(kept?.current === thread.id);
  const shown = folded(thread.said, unfolded);
  const box = { clearAtOnce: true, spellcheck, label: `Reply on “${thread.anchor.quote}”`, placeholder: 'Reply, @ to mention', offers, noFiles };
  return (
    <div
      class={`mg-thread${open ? ' mg-thread-chosen' : ''}${thread.resolved ? ' mg-thread-resolved' : ''}${still ? ' mg-thread-still' : ''}`}
      data-thread={still ? undefined : thread.id}
      data-thread-id={thread.id}
      role="group"
      tabIndex={open ? -1 : 0}
      aria-label={`Comments on “${thread.anchor.quote}”${thread.resolved ? ', resolved' : ''}`}
      onFocus={(event) => event.target === event.currentTarget && !open && event.currentTarget.matches(':focus-visible') && onOpen()}
      onKeyDown={event => {
        if (!open && event.target === event.currentTarget && event.key === 'Enter') {
          event.preventDefault();
          onOpen();
        }
      }}
      onClick={() => !open && onOpen()}
    >
      <p class="mg-thread-quote">{thread.anchor.quote}</p>
      {shown.shown.map((said, i) => (
        <div key={said.id}>
          {i === shown.after && shown.folded > 0 && (
            <button type="button" class="mg-thread-fold" onClick={(event) => (event.stopPropagation(), kept && (kept.current = thread.id), setUnfolded(true))}>
              {foldSaid(shown.folded)}
            </button>
          )}
          <SaidLine said={said} people={people} />
        </div>
      ))}
      {outgoing.map((one) => (
        <Sending key={one.id} state="sending">
          <SaidLine said={one} people={people} />
        </Sending>
      ))}
      {open && (
        <div class="mg-thread-reply">
          {drafts ? <DraftedComposer {...box} drafts={drafts} of={thread.id} anchor={thread.anchor} send={onReply} /> : <Composer {...box} onSend={(sent) => onReply(sent.text, sent.files)} />}
          <button type="button" class="mg-thread-quiet" onClick={onResolve}>
            {thread.resolved ? 'Reopen' : 'Resolve'}
          </button>
        </div>
      )}
    </div>
  );
}
