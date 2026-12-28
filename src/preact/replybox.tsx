// The box a discussion's reply is written in (gap 106): Ctrl+Enter or the button sends, Esc or Cancel lets it be. Where the
// app offers them (moonglass-198), emoji as a channel's composer has them, a button that opens the picker and `:` with two
// letters of a name offering them as they are typed; and a file given to it, chosen, pasted or dropped, handed to the app,
// which answers the words to write in for it (Mythwright's `attachment:<id>`) or refuses it in a sentence said under the box.
// As the classic client's (moonglass-210): the emoji in the box's own corner, the clip under it, and the button at half its
// strength until something is written.

import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { completeWith, triggerAt } from '../core/compose.ts';
import type { ComposerProps } from './composer.tsx';
import type { EmojiItem } from '../core/emoji.ts';
import { colonTyping, EMOJI_SET, putEmoji, shortcodeFound, shortcodeOf, shortcodeWhole } from '../core/emoji.ts';
import { focusLater } from '../core/keyboard.ts';
import type { FileWritten } from '../core/replies.ts';
import { wordsTaken } from '../core/sentwhile.ts';
import { heldNow, mayTakeBack, putHeld, useSettling } from './sentbox.ts';
import { fileAnswer, fileFailed, putWords } from '../core/replies.ts';
import { tooltip } from '../core/tooltip.ts';
import type { BarEmoji } from './composerbar.tsx';
import { ClipMark, SMILE } from './composermarks.tsx';
import { EmojiFace, EmojiPicker } from './emoji.tsx';
import { Popover } from './fields.tsx';
import { OnBody } from './onbody.tsx';

/** What is answered to what was written: nothing where it is done, or a sentence that refuses it. */
export type Answered = void | string | null | Promise<void | string | null>;

export interface ReplyBoxProps extends Pick<ComposerProps, 'offers' | 'triggers'> {
  spellcheck?: boolean;
  label: string;
  placeholder: string;
  sendSaid: string;
  sendingSaid: string;
  onSend: (words: string) => Answered;
  onCancel?: () => void;
  /** Told Esc where no Cancel is drawn: the box may be put away, though nothing in it says so. */
  onAway?: () => void;
  focus?: boolean;
  beside?: ComponentChildren;
  quiet?: boolean;
  /** Emoji offered: a button that opens the picker, and `:` with a name; the app's own and recent ones where it gives them. */
  emoji?: BarEmoji;
  /** Told each file given to the box; answers the words to write for it, a sentence refusing it, or nothing. */
  onFile?: (file: File) => FileWritten | Promise<FileWritten>;
  /** Told once what was written is taken: whether something typed since is left, and whether the keyboard is still the box's. */
  onTaken?: (left: boolean, mayTake: boolean) => void;
}

let lists = 0;

/** A box a reply is written in, with emoji and files where the app offers them. */
export function ReplyBox({ label, placeholder, sendSaid, sendingSaid, onSend, onCancel, onAway, focus, beside, quiet, offers, triggers = ['@'], emoji, onFile, spellcheck = false, onTaken }: ReplyBoxProps) {
  const [words, setWords] = useState('');
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [caret, setCaret] = useState(0);
  const [offerAt, setOfferAt] = useState(0);
  const [letGo, setLetGo] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  const [, redraw] = useState(0);
  const [listId] = useState(() => `mg-reply-emoji-${(lists += 1)}`);
  const held = useRef<HTMLFormElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const smile = useRef<HTMLButtonElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const settling = useSettling();
  // Whether a send is under way, known at once: `busy` is as the box was last drawn.
  const sending = useRef(false);
  // What is written as it is now, for a file or a send answered long after.
  const written = useRef(words);
  written.current = words;
  // Where the caret is to stand once what was just put in is drawn: before the next key, so nothing typed meanwhile is passed.
  const standing = useRef<number | null>(null);
  useLayoutEffect(() => {
    const box = area.current;
    const to = standing.current;
    if (to === null || !box) return;
    standing.current = null;
    if (document.activeElement !== box) focusLater(() => area.current, { still: true });
    box.setSelectionRange(to, to);
  });
  // Where the caret is, or was as the box last had the keyboard: the box itself keeps it.
  const caretNow = () => Math.min(area.current?.selectionStart ?? written.current.length, written.current.length);
  useEffect(() => {
    if (focus) focusLater(() => area.current);
  }, []);

  const items: readonly EmojiItem[] = emoji?.own ? [...emoji.own, ...EMOJI_SET] : EMOJI_SET;
  const colon = emoji ? colonTyping(words, caret) : null;
  const asked = offers && !colon ? triggerAt(words, caret, triggers) : null;
  const offered = colon && colon.from !== letGo ? shortcodeFound(items, colon.typed) : asked && asked.start !== letGo ? offers!(asked) : [];
  const chosen = Math.min(offerAt, Math.max(0, offered.length - 1));

  const write = (next: { text: string; caret: number }) => {
    written.current = next.text;
    standing.current = next.caret;
    setWords(next.text);
    setCaret(next.caret);
    redraw((n) => n + 1);
  };
  const recent = (one: string) => emoji?.onRecent?.([one, ...(emoji.recent ?? []).filter((each) => each !== one)].slice(0, 24));
  const takeOffered = (one: (typeof offered)[number]) => {
    if ('emoji' in one && colon) {
      write(putEmoji(words, caret, colon.from, one.emoji));
      recent(one.emoji);
    } else if ('insert' in one && asked) {
      write(completeWith(words, asked.start, caret, one.insert));
    }
    setOfferAt(0);
    setLetGo(null);
  };
  const putChosen = (one: string) => {
    const at = caretNow();
    write(putEmoji(words, at, at, one));
    recent(one);
  };

  // Words the box did not have typed into it, written without giving it the keyboard.
  const writeAway = (next: { text: string; start: number; end: number }) => {
    putHeld(area.current, next);
    settling.wrote();
    written.current = next.text;
    setWords(next.text);
    setCaret(next.start);
  };

  // Each file in turn: the app's words written where the caret was, a refusal said under the box. A file may be answered
  // long after it was given, so the keyboard is taken only where nobody has gone elsewhere.
  const give = async (files: readonly File[]) => {
    if (!onFile) return;
    for (const file of files) {
      setAdding(file.name);
      let answer: ReturnType<typeof fileAnswer>;
      try {
        answer = fileAnswer(await onFile(file));
      } catch (error) {
        answer = { refused: fileFailed(file.name, error) };
      }
      setAdding(null);
      if (answer && 'refused' in answer) setRefused(answer.refused);
      else if (answer) {
        setRefused(null);
        // After what the file before it wrote, where that is not drawn yet.
        const next = putWords(written.current, standing.current ?? caretNow(), answer.write);
        if (mayTakeBack(held.current)) write(next);
        else writeAway({ text: next.text, start: next.caret, end: next.caret });
      }
    }
    if (mayTakeBack(held.current)) focusLater(() => area.current);
  };

  const send = async (event?: Event) => {
    event?.preventDefault();
    if (!settling.flush()) return;
    // Read as they are now: the change just made may not be drawn yet.
    const sent = written.current;
    if (!sent.trim() || sending.current) return;
    sending.current = true;
    setBusy(true);
    let refusal: string | null = null;
    try {
      refusal = (await onSend(sent.trim())) || null;
    } catch (error) {
      refusal = error instanceof Error ? error.message : String(error);
    }
    // At once: Send is free and a refusal is said. The box was not locked meanwhile: what was typed since stays
    // (moonglass-389).
    sending.current = false;
    setBusy(false);
    setRefused(refusal);
    if (refusal !== null) return;
    const typed = written.current !== sent;
    settling.settle(typed && wordsTaken(sent, heldNow(area.current, written.current)) !== null, true, () => {
      const next = wordsTaken(sent, heldNow(area.current, written.current));
      // Not by `write`, which gives the box the keyboard.
      if (next) writeAway(next);
      onTaken?.(written.current.trim() !== '', mayTakeBack(held.current));
    });
  };
  const keys = (event: KeyboardEvent) => {
    event.stopPropagation();
    // While names or emoji are offered: ↑ ↓ move, Enter or Tab take one, Esc lets them go.
    if (offered.length && !event.isComposing && event.target === area.current) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        return setOfferAt((chosen + (event.key === 'ArrowDown' ? 1 : offered.length - 1)) % offered.length);
      }
      if ((event.key === 'Enter' && !event.ctrlKey && !event.metaKey) || event.key === 'Tab') {
        event.preventDefault();
        return takeOffered(offered[chosen]!);
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        return setLetGo(colon?.from ?? asked!.start);
      }
    }
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) void send(event);
    const away = onCancel ?? onAway;
    if (event.key === 'Escape' && away) {
      event.preventDefault();
      away();
    }
  };
  const caretFrom = (box: HTMLTextAreaElement) => setCaret(box.selectionStart);

  return (
    <form ref={held} class="mg-reply-box" onSubmit={send} onKeyDown={keys}>
      <div class="mg-reply-field" data-emoji={emoji ? '' : undefined}>
        {offered.length > 0 && (
          <ul class={colon ? 'mg-composer-offers mg-composer-emoji-offers' : 'mg-composer-offers'} id={listId} role="listbox" aria-label={colon ? 'Emoji' : 'Offered'}>
            {offered.map((one, index) => (
              <li key={'emoji' in one ? one.emoji : one.id} id={`${listId}-${index}`} role="option" aria-selected={index === chosen} onPointerDown={(event) => event.preventDefault()} onPointerMove={() => setOfferAt(index)} onClick={() => takeOffered(one)}>
                {'emoji' in one ? (
                  <>
                    <span class="mg-composer-offer-face">
                      <EmojiFace item={one} emoji={one.emoji} />
                    </span>
                    <span class="mg-composer-offer-label">:{shortcodeOf(one)}:</span>
                  </>
                ) : (
                  <>
                    <span class="mg-composer-offer-label">{one.label}</span>
                    {one.hint && <span class="mg-composer-offer-hint">{one.hint}</span>}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        <textarea
          ref={area}
          class="mg-input mg-textbox"
          spellcheck={spellcheck}
          aria-label={label}
          placeholder={placeholder}
          rows={quiet ? 2 : 3}
          value={words}
          aria-autocomplete={offers || emoji ? 'list' : undefined}
          aria-controls={offered.length ? listId : undefined}
          aria-activedescendant={offered.length ? `${listId}-${chosen}` : undefined}
          onInput={(event) => {
            const box = event.currentTarget;
            // A name closed with its colon (`:thumbs_up:`) is its emoji at once.
            const whole = emoji && box.selectionStart === box.selectionEnd ? shortcodeWhole(items, box.value, box.selectionStart) : null;
            if (whole) return write({ text: box.value.slice(0, whole.from) + whole.emoji + box.value.slice(box.selectionStart), caret: whole.from + whole.emoji.length });
            written.current = box.value;
            setWords(box.value);
            caretFrom(box);
            if (letGo !== null && !triggerAt(box.value, box.selectionStart, triggers) && !colonTyping(box.value, box.selectionStart)) setLetGo(null);
          }}
          onKeyUp={(event) => caretFrom(event.currentTarget)}
          onClick={(event) => caretFrom(event.currentTarget)}
          {...settling.on}
          onPaste={(event) => {
            const files = [...(event.clipboardData?.files ?? [])];
            if (!onFile || !files.length) return;
            event.preventDefault();
            void give(files);
          }}
          onDragOver={(event) => onFile && event.dataTransfer?.types.includes('Files') && event.preventDefault()}
          onDrop={(event) => {
            const files = [...(event.dataTransfer?.files ?? [])];
            if (!onFile || !files.length) return;
            event.preventDefault();
            void give(files);
          }}
        />
        {emoji && (
          <button ref={smile} type="button" class="mg-reply-tool mg-reply-face" data-tool="emoji" aria-label="Emoji" aria-haspopup="dialog" aria-expanded={picking} {...tooltip('Put an emoji in: or type : and its name')} onMouseDown={(event) => event.preventDefault()} onClick={() => setPicking(!picking)}>
            <svg width={15} height={15} viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width={1.3} stroke-linecap="round" aria-hidden="true">
              <path d={SMILE} />
            </svg>
          </button>
        )}
      </div>
      {refused && (
        <p class="mg-reply-refused" role="alert">
          {refused}
        </p>
      )}
      {adding && (
        <p class="mg-reply-adding" role="status">
          Adding {adding}…
        </p>
      )}
      <div class="mg-reply-box-acts">
        {onFile && (
          <span class="mg-reply-box-tools">
            <button type="button" class="mg-reply-tool" data-tool="file" aria-label="Add a file" disabled={busy || adding !== null} {...tooltip('Add a file (drop or paste one here too)')} onClick={() => picker.current?.click()}>
              <ClipMark />
            </button>
            <input ref={picker} type="file" multiple hidden tabIndex={-1} onChange={(event) => void give([...(event.currentTarget.files ?? [])]).then(() => picker.current && (picker.current.value = ''))} />
          </span>
        )}
        {beside !== undefined && <span class="mg-reply-box-beside">{beside}</span>}
        {onCancel && (
          <button type="button" class="mg-control mg-button ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" class={`mg-control mg-button${quiet ? '' : ' primary'}`} disabled={!words.trim() || busy} aria-busy={busy || undefined}>
          {busy ? sendingSaid : sendSaid}
        </button>
      </div>
      {emoji && (
        <OnBody>
          <Popover open={picking} anchor={() => smile.current} close={() => setPicking(false)} label="Emoji" role="presentation" class="mg-emoji-pop">
            <EmojiPicker
              label="Emoji"
              own={emoji.own}
              recent={emoji.recent}
              onRecent={emoji.onRecent}
              look={emoji.look}
              onAdd={emoji.onAdd && (() => (setPicking(false), emoji.onAdd?.()))}
              adding={emoji.adding}
              onRemove={emoji.onRemove}
              onChoose={(one) => {
                setPicking(false);
                putChosen(one);
              }}
              onClose={() => {
                setPicking(false);
                smile.current?.focus();
              }}
            />
          </Popover>
        </OnBody>
      )}
    </form>
  );
}
