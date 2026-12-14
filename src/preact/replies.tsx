// Replies drawn as a tree (gap 106), as Mythwright's page discussion draws them: what answered the page first, while it
// stands answered; how many replies; a box to say something on the page; then each reply under the one it answers, a step
// in with a line at its left, no deeper than eight, who said it and when over its words, Reply beside it opening a box
// under it, and Mark as the answer for whoever may mark. A long chain starts folded past its third reply, saying how many
// are under the fold; the chain that holds the answer, or the reply the page was opened at, never does. Everything said
// or marked is the app's to answer: nothing, or a sentence that refuses it, said under its box with the words kept.
//
// The keys: ↑ ↓ along the replies as drawn, Home and End, ← to the reply answered, → into what answers it (a fold opened
// on the way), Enter or r to reply, Esc out of a box back to its reply.
//
//   <Replies replies={replies} answer={answered} onReply={(words, parent) => api.reply(words, parent)}
//     onMark={(seq) => api.answer(seq)} />

import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { focusLater } from '../core/keyboard.ts';
import { messageTime } from '../core/messages.ts';
import type { Reply, ReplyNode } from '../core/replies.ts';
import { answerOf, chainTo, drawnOrder, foldedAtFirst, moreReplies, REPLY_DEPTH, repliesSaid, repliesUnder, replyTree } from '../core/replies.ts';
import { Avatar } from './avatar.tsx';
import { TextBox } from './fields.tsx';
import { Prose } from './prose.tsx';

/** What a change is answered with: nothing where it is done, or a sentence that refuses it. */
type Answered = void | string | null | Promise<void | string | null>;

export interface RepliesProps {
  /** What the list is called, for those who cannot see it. */
  label?: string;
  replies: readonly Reply[];
  /** The reply that answered the page, by its number: drawn over the replies, and marked where it stands. */
  answer?: number | null;
  /** The reply the page was opened at: marked, its chain never folded, and brought into view once. */
  asked?: number | null;
  /** Says something: under `parent`, or on the page itself where it is null. Without it nobody may reply. */
  onReply?: (words: string, parent: number | null) => Answered;
  /** Marks a reply as what answered the page, or none. Without it nobody may mark one. */
  onMark?: (seq: number | null) => Answered;
  /** The box at the head that says something on the page itself; by default there where one may reply. */
  post?: boolean;
  postLabel?: string;
  /** What answered the page and how many replies, over the tree; by default there. */
  heads?: boolean;
  /** A reply's words; by default `Prose` of its body, compact. */
  words?: (reply: Reply) => ComponentChildren;
  /** A reply's time in words; by default the hour and minute. */
  time?: (at: number) => string;
  /** Each reply's face before its name; Mythwright's has none, so by default none. */
  faces?: boolean;
  /** The deepest a reply is drawn. */
  depth?: number;
}

/** A box a reply is written in: Ctrl+Enter or the button sends, Esc or Cancel lets it be. */
function ReplyBox({ label, placeholder, sendSaid, sendingSaid, onSend, onCancel, focus }: { label: string; placeholder: string; sendSaid: string; sendingSaid: string; onSend: (words: string) => Answered; onCancel?: () => void; focus?: boolean }) {
  const [words, setWords] = useState('');
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const held = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (focus) focusLater(() => held.current?.querySelector('textarea'));
  }, []);
  const send = async (event?: Event) => {
    event?.preventDefault();
    if (!words.trim() || busy) return;
    setBusy(true);
    const said = await onSend(words.trim());
    setBusy(false);
    if (typeof said === 'string' && said) return setRefused(said);
    setRefused(null);
    setWords('');
  };
  return (
    <form
      ref={held}
      class="mg-reply-box"
      onSubmit={send}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) void send(event);
        if (event.key === 'Escape' && onCancel) {
          event.preventDefault();
          onCancel();
        }
      }}
    >
      <TextBox aria-label={label} placeholder={placeholder} value={words} rows={3} onInput={setWords} />
      {refused && (
        <p class="mg-reply-refused" role="alert">
          {refused}
        </p>
      )}
      <div class="mg-reply-box-acts">
        {onCancel && (
          <button type="button" class="mg-control mg-button ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" class="mg-control mg-button primary" disabled={!words.trim() || busy} aria-busy={busy || undefined}>
          {busy ? sendingSaid : sendSaid}
        </button>
      </div>
    </form>
  );
}

export function Replies({ label = 'Replies', replies, answer = null, asked = null, onReply, onMark, post = true, postLabel = 'Reply to the page', heads = true, words, time = messageTime, faces = false, depth = REPLY_DEPTH }: RepliesProps) {
  const top = replyTree(replies, depth);
  const answered = answerOf(replies, answer);
  const kept = [answered?.seq, asked].filter((seq): seq is number => typeof seq === 'number');
  const usual = foldedAtFirst(top, kept);
  // The folds turned from how they start, kept while the part is drawn.
  const [turned, setTurned] = useState<ReadonlySet<number>>(new Set());
  const folded = new Set([...usual].filter((seq) => !turned.has(seq)));
  const [open, setOpen] = useState<number | null>(null);
  const order = drawnOrder(top, folded);
  // The reply that holds the keys' place: the one asked for, else the first.
  const [at, setAt] = useState<number | null>(asked);
  const current = order.some((node) => node.reply.seq === at) ? at : (order[0]?.reply.seq ?? null);
  const list = useRef<HTMLUListElement>(null);
  const element = (seq: number) => list.current?.querySelector<HTMLElement>(`[data-reply="${seq}"] > .mg-reply-body`);
  const go = (seq: number) => {
    setAt(seq);
    focusLater(() => element(seq));
  };
  const unfold = (seq: number) => setTurned((was) => new Set([...was, seq].filter((one) => usual.has(one))));

  // Brought into view once, as it is first drawn.
  const brought = useRef<number | null>(null);
  useEffect(() => {
    if (asked === null || brought.current === asked) return;
    brought.current = asked;
    element(asked)?.scrollIntoView({ block: 'center' });
  }, [asked, replies.length]);

  const keys = (event: KeyboardEvent, node: ReplyNode) => {
    if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return;
    const here = order.findIndex((one) => one.reply.seq === node.reply.seq);
    const to = (one: ReplyNode | undefined) => {
      if (!one) return;
      event.preventDefault();
      go(one.reply.seq);
    };
    if (event.key === 'ArrowDown') to(order[here + 1]);
    else if (event.key === 'ArrowUp') to(order[here - 1]);
    else if (event.key === 'Home') to(order[0]);
    else if (event.key === 'End') to(order[order.length - 1]);
    else if (event.key === 'ArrowLeft') {
      const chain = chainTo(replies, node.reply.seq);
      const above = order.find((one) => one.reply.seq === chain[chain.length - 2] && one.depth < node.depth);
      to(above);
    } else if (event.key === 'ArrowRight' && node.under.length > 0) {
      event.preventDefault();
      unfold(node.reply.seq);
      go(node.under[0]!.reply.seq);
    } else if ((event.key === 'Enter' || event.key === 'r') && onReply) {
      event.preventDefault();
      setOpen(node.reply.seq);
    }
  };

  const drawn = (node: ReplyNode): ComponentChildren => {
    const { reply } = node;
    const isAnswer = answered?.seq === reply.seq;
    const isFolded = folded.has(reply.seq);
    const back = () => {
      setOpen(null);
      go(reply.seq);
    };
    return (
      <li key={reply.seq} class="mg-reply" data-reply={reply.seq} data-depth={node.depth} data-answer={isAnswer || undefined} data-asked={asked === reply.seq || undefined} data-folded={node.under.length > 0 ? String(isFolded) : undefined}>
        <article class="mg-reply-body" tabIndex={current === reply.seq ? 0 : -1} aria-label={`${reply.who || 'Somebody'}, ${time(reply.at)}${isAnswer ? ', answered it' : ''}`} aria-current={asked === reply.seq ? 'true' : undefined} onKeyDown={(event) => keys(event, node)} onFocus={(event) => event.target === event.currentTarget && setAt(reply.seq)}>
          <header class="mg-reply-head">
            {faces && <Avatar who={{ id: reply.by ?? reply.who, name: reply.who || 'Somebody', picture: reply.picture }} size="small" />}
            <strong class="mg-reply-who">{reply.who || 'Somebody'}</strong>
            <time class="mg-reply-time" dateTime={new Date(reply.at).toISOString()}>
              {time(reply.at)}
            </time>
            {isAnswer && <span class="mg-reply-answered">answered it</span>}
          </header>
          <div class="mg-reply-words">{reply.deleted ? <p class="mg-reply-gone">Deleted.</p> : words ? words(reply) : <Prose source={reply.body} compact />}</div>
          {(onReply || (onMark && !reply.deleted)) && (
            <footer class="mg-reply-acts">
              {onReply && (
                <button type="button" class="mg-reply-act" data-act="reply" aria-expanded={open === reply.seq} onClick={() => (open === reply.seq ? back() : setOpen(reply.seq))}>
                  Reply
                </button>
              )}
              {onMark && !reply.deleted && (
                <button type="button" class="mg-reply-act" data-act="mark" onClick={() => void onMark(isAnswer ? null : reply.seq)}>
                  {isAnswer ? 'Not the answer' : 'Mark as the answer'}
                </button>
              )}
            </footer>
          )}
          {open === reply.seq && onReply && (
            <ReplyBox
              focus
              label={`Reply to ${reply.who || 'this'}`}
              placeholder="Write a reply"
              sendSaid="Reply"
              sendingSaid="Replying…"
              onCancel={back}
              onSend={async (said) => {
                const no = await onReply(said, reply.seq);
                if (!(typeof no === 'string' && no)) back();
                return no;
              }}
            />
          )}
        </article>
        {node.under.length > 0 &&
          (isFolded ? (
            <button
              type="button"
              class="mg-reply-more"
              aria-expanded="false"
              onClick={() => {
                unfold(reply.seq);
                go(node.under[0]!.reply.seq);
              }}
            >
              {moreReplies(repliesUnder(node))}
            </button>
          ) : (
            <ul class="mg-replies-under">{node.under.map(drawn)}</ul>
          ))}
      </li>
    );
  };

  return (
    <section class="mg-replies" aria-label={label}>
      {heads && answered && (
        <section class="mg-replies-answer" aria-label="What answered it">
          <h2 class="mg-replies-label">Answered by {answered.who || 'somebody'}</h2>
          <div class="mg-replies-answer-words">{words ? words(answered) : <Prose source={answered.body} compact />}</div>
          <time class="mg-reply-time" dateTime={new Date(answered.at).toISOString()}>
            {time(answered.at)}
          </time>
        </section>
      )}
      {heads && <h2 class="mg-replies-label mg-replies-count">{repliesSaid(replies)}</h2>}
      {post && onReply && <ReplyBox label={postLabel} placeholder="Say something on this page" sendSaid="Post" sendingSaid="Posting…" onSend={(said) => onReply(said, null)} />}
      {top.length === 0 ? (
        <p class="mg-replies-none">Nobody has replied yet.</p>
      ) : (
        <ul ref={list} class="mg-replies-tree">
          {top.map(drawn)}
        </ul>
      )}
    </section>
  );
}
