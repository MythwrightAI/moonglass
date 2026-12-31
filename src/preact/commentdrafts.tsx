// What is half written on a text's comments, kept as its boxes go and come (moonglass-438): the words are in a
// `CommentDrafts`, the app's or one of the part's own, read as a box is drawn and written as it is written in. A box that
// is no longer drawn writes nothing; where what it sent is refused, the words go back to the box drawn in its place, or
// into the store. The rules are `src/core/comments.ts`.

import type { ComponentProps } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Anchor, CommentDrafts, Said } from '../core/comments.ts';
import { commentDrafts, keptBegun, keptOpen, keptReply, openAgain, wordsBack } from '../core/comments.ts';
import { Composer } from './composer.tsx';

/** Which box: a thread's by its id, or a new comment's. */
type Of = string | null;

interface Drawn {
  /** Which store this is, so that a box drawn for one is never drawn on for another. */
  id: number;
  /** The boxes drawn now, each with what puts refused words back in it. */
  boxes: Map<Of, Set<(words: string, why: string) => void>>;
  /** The parts drawn now, told where words for a new comment came back to the store. */
  views: Set<() => void>;
  /** One more each time a box's words are cancelled: what it had on its way does not come back. */
  turns: Map<Of, number>;
}

const drawn = new WeakMap<CommentDrafts, Drawn>();
let stores = 0;
const drawnOf = (drafts: CommentDrafts): Drawn => {
  const had = drawn.get(drafts);
  if (had) return had;
  const made: Drawn = { id: (stores += 1), boxes: new Map(), views: new Set(), turns: new Map() };
  drawn.set(drafts, made);
  return made;
};

type DraftedProps = Omit<ComponentProps<typeof Composer>, 'initial' | 'onText' | 'onSend' | 'returned'> & {
  drafts: CommentDrafts;
  of: Of;
  anchor: Anchor;
  send: (text: string, files: readonly File[]) => Promise<string | void> | string | void;
};

/** A comment's box whose words are kept in `drafts`; another store is another box. */
export function DraftedComposer(props: DraftedProps) {
  return <Box key={drawnOf(props.drafts).id} {...props} />;
}

function Box({ drafts, of, anchor, send, ...composer }: DraftedProps) {
  const there = useRef(true);
  useLayoutEffect(() => () => void (there.current = false), []);
  const on = useRef(anchor);
  on.current = anchor;
  const initial = useMemo(() => (of === null ? drafts.get().begun?.words : drafts.get().replies[of]) ?? '', []);
  return (
    <Composer
      {...composer}
      initial={initial}
      onText={(words) => there.current && drafts.set(of === null ? keptBegun(drafts.get(), on.current, words) : keptReply(drafts.get(), of, words))}
      returned={(put) => {
        const { boxes } = drawnOf(drafts);
        const same = boxes.get(of) ?? new Set();
        boxes.set(of, same.add(put));
        return () => void same.delete(put);
      }}
      onSend={async (sent) => {
        const at = on.current;
        const turn = drawnOf(drafts).turns.get(of);
        const why = await send(sent.text, sent.files);
        const now = drawnOf(drafts);
        if (why && !there.current && turn === now.turns.get(of)) {
          const box = [...(now.boxes.get(of) ?? [])].at(-1);
          if (box) box(sent.text, why);
          else {
            drafts.set(wordsBack(drafts.get(), of, at, sent.text));
            for (const view of [...now.views]) view();
          }
        }
        return why;
      }}
    />
  );
}

interface Writing {
  drafts: CommentDrafts;
  chosen: string | null;
  drafting: Anchor | null;
  outgoing: Record<string, Said[]>;
}

const begunWith = (drafts: CommentDrafts): Writing => ({ drafts, chosen: openAgain(drafts.get()), drafting: drafts.get().begun?.anchor ?? null, outgoing: {} });

/**
 * The thread open, the new comment being written and what is on its way, for a part that draws comments: begun from what
 * `given` keeps, or from a store of the part's own. Another store in its place begins again with nothing of the last.
 */
export function useWriting(given: CommentDrafts | undefined) {
  const own = useMemo(commentDrafts, []);
  const drafts = given ?? own;
  const [held, setHeld] = useState(() => begunWith(drafts));
  const now = held.drafts === drafts ? held : begunWith(drafts);
  if (now !== held) setHeld(now);
  // Asked by a drawing whose store has since been replaced, a change is let go of.
  const change = (make: (was: Writing) => Partial<Writing>) => setHeld((was) => (was.drafts === drafts ? { ...was, ...make(was) } : was));
  useLayoutEffect(() => {
    const { views } = drawnOf(drafts);
    const came = () => change((was) => ({ drafting: was.drafting ?? drafts.get().begun?.anchor ?? null }));
    views.add(came);
    return () => void views.delete(came);
  }, [drafts]);
  return {
    drafts,
    chosen: now.chosen,
    drafting: now.drafting,
    outgoing: now.outgoing,
    setChosen(chosen: string | null) {
      drafts.set(keptOpen(drafts.get(), chosen));
      change(() => ({ chosen }));
    },
    /** A new comment begun on `anchor`: words written for one begun before stay in its box, now on these. */
    begin(anchor: Anchor) {
      const { begun } = drafts.get();
      if (begun) drafts.set(keptBegun(drafts.get(), anchor, begun.words));
      change(() => ({ drafting: anchor }));
    },
    cancel() {
      const { turns } = drawnOf(drafts);
      turns.set(null, (turns.get(null) ?? 0) + 1);
      if (now.drafting) drafts.set(keptBegun(drafts.get(), now.drafting, ''));
      change(() => ({ drafting: null }));
    },
    /** A new comment is taken and nothing written since. */
    started: (anchor: Anchor) => change((was) => ({ drafting: was.drafting === anchor ? null : was.drafting })),
    /** Another thread is opened from outside: a new comment with nothing in it is put away. */
    putAway: () => change((was) => ({ drafting: drafts.get().begun ? was.drafting : null })),
    setOutgoing: (make: (was: Record<string, Said[]>) => Record<string, Said[]>) => change((was) => ({ outgoing: make(was.outgoing) })),
  };
}
