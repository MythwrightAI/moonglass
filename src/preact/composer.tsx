// A composer, ported from Mythwright's channel composer (read only): one field that grows with its words, a + at its
// start to attach (a file picker, or a small menu the app fills), and an inline send button at its end, enabled only
// when there is something to send. Enter sends, Shift+Enter makes a new line, Esc lets the field go. Files are also
// attached by dropping them on it or pasting them in; each shows as a chip above the field with a remove ×, a picture
// as a thumbnail. It uploads nothing: the app is handed `{ text, files }` and decides where files go.
//
// The look is flush: the field has its own fill and no border, and no ring while typed in: the caret shows it.

import { focusLater } from '../core/keyboard.ts';
import type { FormatTool } from '../core/format.ts';
import { FORMAT_TOOLS, formatWritten } from '../core/format.ts';
import { BAR_TOOLS, barHas } from '../core/composerbar.ts';
import type { EmojiItem } from '../core/emoji.ts';
import { colonTyping, EMOJI_SET, putEmoji, shortcodeFound, shortcodeOf, shortcodeWhole } from '../core/emoji.ts';
import { ComposerTools, toolOfPress } from './composertools.tsx';
import type { BarEmoji, SecondSend } from './composerbar.tsx';
import { ComposerBar } from './composerbar.tsx';
import { ClipMark } from './composermarks.tsx';
import { EmojiFace } from './emoji.tsx';
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { focusOpened, pressedAgain, usePutAway } from './opener.ts';
import type { Presented } from './presence.tsx';
import { presenceProps, usePresence } from './presence.tsx';
import type { Offer } from '../core/compose.ts';
import { filesRefused, filesTaken, wordsRefused, wordsTaken } from '../core/sentwhile.ts';
import type { Held } from '../core/sentwhile.ts';
import { heldNow, mayTakeBack, putHeld, useSettling } from './sentbox.ts';
import { canSend, completeWith, dataOf, fitWay, GLASS_LINE, GLASS_SIZE, isPicture, keyOf, letterShift, pasteOf, pasteSaid, pastedName, recallStep, sizeSaid, triggerAt, typingSaid } from '../core/compose.ts';
import { tooltip } from '../core/tooltip.ts';
import { Viewer } from './viewer.tsx';
import { mac } from './palette.tsx';

/**
 * Where the font the page has draws the middle of its lower-case letters against a glass field's line, set on the root
 * as `--mg-field-shift` (whole pixels), so the words sit on the line's middle with the + and Send beside them.
 */
export function centreLetters(): void {
  const pen = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  if (!pen) return;
  pen.font = `400 ${GLASS_SIZE}px ${getComputedStyle(document.body).fontFamily}`;
  const x = pen.measureText('x');
  if (!x.fontBoundingBoxAscent) return;
  document.documentElement.style.setProperty('--mg-field-shift', `${letterShift(x.fontBoundingBoxAscent, x.fontBoundingBoxDescent, x.actualBoundingBoxAscent, GLASS_LINE)}px`);
}

export interface Sent {
  text: string;
  files: File[];
  /** Sent by the second send beside Send (`second`), as Mythwright's Ask them to discuss. */
  second?: boolean;
}

/** What an item of the + menu may do to the composer. */
export interface ComposerHands {
  attach(files: File[]): void;
  /** Puts words in at the caret. */
  insert(text: string): void;
}

/** An item of the + button's menu, beside attaching files (a link, a screenshot). */
export interface ComposerAction {
  id: string;
  label: string;
  run: (composer: ComposerHands) => void | Promise<void>;
}

export interface ComposerProps {
  /** The browser's own spell check under what is written; off until an app asks for it. */
  spellcheck?: boolean;
  /** Told what was written and attached; return `false` (or a promise of it) to keep both, as when sending failed. */
  onSend: (sent: Sent) => void | boolean | string | Promise<void | boolean | string>;
  /** What the field says while empty. */
  placeholder?: string;
  /** The field's name for a screen reader. */
  label?: string;
  /** What the file picker offers (`image/*`, `.pdf`). */
  accept?: string;
  /** Items of the + button's menu after "Attach files…"; with none, + opens the file picker straight away. */
  actions?: readonly ComposerAction[];
  disabled?: boolean;
  /** Told the words as they change, for a draft kept elsewhere. */
  onText?: (text: string) => void;
  /** The words to begin with. */
  initial?: string;
  /** Lines the field grows to before it scrolls. */
  rows?: number;
  /** Send may be pressed with nothing written or attached (as when choices picked elsewhere are what is sent). */
  mayBeEmpty?: boolean;
  /** Drawn where the send button is, in its place (as a step that must come first, before anything can be sent). */
  end?: ComponentChildren;
  /**
   * How it is drawn: `plain` (flush, its own fill) or `glass` (a pane of glass over what is behind it: a thin light
   * edge, a sheen, what is behind blurred at the full tier; 17 px words on a 26 px line, whole pixels, the letters on
   * the line's middle for the font the page has; 14 px corners, the owner's one exception to square corners).
   */
  look?: 'plain' | 'glass' | 'flush';
  /**
   * The formatting toolbar over the words (gap 16): `true` for every tool, or the tools by name; folded under "…" where
   * the row has no room for them all, each with its tip and keys (Ctrl+B, Ctrl+I, Ctrl+E, Ctrl+Shift+X).
   */
  tools?: boolean | readonly FormatTool[];
  /**
   * What is offered as a word is typed after a trigger (`@` anywhere, `/` at the start): people, agents, commands. ↑ ↓
   * move, Enter or Tab take one, Esc lets the offers go (decision 0029).
   */
  offers?: (ask: { trigger: string; query: string }) => readonly Offer[];
  /** The triggers that ask for offers; `@` and `/` unless said. */
  triggers?: readonly string[];
  /** What was sent before, oldest first: ↑ in the empty field recalls it, ↓ goes back (decision 0029). */
  recall?: readonly string[];
  /**
   * Cleared the moment it is sent, the app drawing what was sent at once, faint (decision 0029); if `onSend` answers
   * `false`, or a sentence (the refusal), the words and files are put back, and the sentence said under the field.
   */
  clearAtOnce?: boolean;
  /**
   * Told once a message is taken and what was sent has left the box: whether something typed or attached since is in it.
   * An app that puts its box away once a message is kept does so here, where nothing is left.
   */
  onTaken?: (left: boolean) => void;
  /**
   * Handed, while it is drawn, what puts back words another box sent from here and had refused after it was gone
   * (moonglass-438): before what is written now, with the sentence under the field.
   */
  returned?: (put: (words: string, why: string) => void) => () => void;
  /**
   * How it is laid out (gap 100): `inline` (the + and Send in the field's row, the tools over it) or `bar`, as
   * Mythwright's channels draw it: one bar over the words with attaching, the emoji, the tools, Widen, a second send and
   * Send, folding under "…" in Mythwright's order as it narrows, the words under it; `tools: true` is then Mythwright's
   * set, the kind of line among them.
   */
  layout?: 'inline' | 'bar';
  /**
   * Emoji: on the bar a button that opens the picker (the app's own and its recent ones given here), and anywhere `:`
   * with two letters of a name offers emoji (↑ ↓, Enter or Tab), a whole `:name:` made its emoji at once.
   */
  emoji?: boolean | BarEmoji;
  /** Widen, on the bar: the app moves the composer where there is more room and back; while `wide` Enter makes a new line and Ctrl+Enter sends. */
  wide?: boolean;
  onWide?: () => void;
  /** What Widen says it does, where the app knows where the room is (`Write in the panel at the right, where there is more room`). */
  wideLabel?: string;
  /**
   * Told of files as they come, chosen, pasted or dropped (gap 195), before they are taken in: it answers the ones to
   * take (some, all, or none with `null` or `[]`), at once or after a question of its own; nothing, and all are taken.
   */
  onFiles?: (files: File[]) => readonly File[] | null | void | Promise<readonly File[] | null | void>;
  /** Where what is written takes no files: none is offered, and files pasted or dropped are refused in this sentence. */
  noFiles?: string;
  /** A second send beside Send, or what the words written make it (null for none now): it sends with `second: true`. */
  second?: SecondSend | null | ((text: string) => SecondSend | null);
}

interface Attached {
  id: number;
  file: File;
  /** A thumbnail's address, for a picture; let go when the chip goes. */
  url: string | null;
}

let next = 1;
let offerLists = 0;

/**
 * A box to write a message in: it grows, takes files by a paste or a drop, offers names after `@`, and sends.
 * @also chat input, message box, reply, comment box, attach a photo, send
 * @not for a message that is sent; not an editor of a document that is kept.
 */
export function Composer({ onSend, placeholder = 'Write a message', label = 'Message', accept, actions = [], disabled = false, onText, initial = '', rows = 8, mayBeEmpty = false, end, look = 'plain', offers, triggers = ['@', '/'], recall, clearAtOnce = false, tools = false, layout = 'inline', emoji = false, wide = false, onWide, wideLabel, second, onFiles, noFiles, spellcheck = false, onTaken, returned }: ComposerProps) {
  const barred = layout === 'bar';
  const toolList: readonly FormatTool[] = tools === true ? (barred ? BAR_TOOLS : FORMAT_TOOLS) : tools || [];
  const emojiGiven: BarEmoji | null = emoji === true ? {} : emoji || null;
  const emojiItems: readonly EmojiItem[] = emojiGiven?.own ? [...emojiGiven.own, ...EMOJI_SET] : EMOJI_SET;
  const room = useRef<HTMLDivElement>(null);
  const [text, setText] = useState(initial);
  // The offers' list has an id of its own, so two composers on a page (a reply beside a new comment) never share one.
  const [offersId] = useState(() => `mg-composer-offers-${(offerLists += 1)}`);
  const [attached, setAttached] = useState<Attached[]>([]);
  const [viewing, setViewing] = useState<number | null>(null);
  // The words and files as they are now, for an answer that comes long after they were sent.
  const written = useRef(text);
  const filed = useRef(attached);
  const settling = useSettling();
  // Whether a send is under way, known at once: `busy` is as the box was last drawn.
  const sending = useRef(false);
  const keep = (change: (was: Attached[]) => Attached[]) => {
    const was = filed.current;
    const now = (filed.current = change(was));
    setAttached(now);
    // The file looked at stays the one looked at, wherever it stands now.
    setViewing((at) => (at === null || !was[at] ? at : now.indexOf(was[at]) < 0 ? null : now.indexOf(was[at])));
  };
  const [over, setOver] = useState(false);
  const [menu, setMenu] = useState(false);
  // The + menu rises from the button at its bottom left, and leaves the same way.
  const menuShown = usePresence(menu, { kind: 'pop', origin: 'bottom left' });
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // The note under the field is a refusal (said as an alert) rather than a word about a paste.
  const [refused, setRefused] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const [caret, setCaret] = useState(initial.length);
  const [offerAt, setOfferAt] = useState(0);
  // Offers let go by Esc for the word they were for, until another is typed.
  const [letGo, setLetGo] = useState<number | null>(null);
  const recalled = useRef<number | null>(null);
  // Where the caret goes once new words are in the field: put there as they are drawn, before the next key.
  const placeCaret = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (placeCaret.current === null) return;
    field.current?.setSelectionRange(placeCaret.current, placeCaret.current);
    placeCaret.current = null;
  });
  const asked = offers ? triggerAt(text, caret, triggers) : null;
  const offered = asked && asked.start !== letGo ? offers!(asked) : [];
  // Emoji for a `:` and a name being typed, where nothing else is offered (gap 100).
  const colon = emojiGiven && !offered.length ? colonTyping(text, caret) : null;
  const emojiOffered = colon && colon.from !== letGo ? shortcodeFound(emojiItems, colon.typed) : [];
  const keptEmoji = useRef(emojiOffered);
  const lastOffered = useRef<'emoji' | 'offers'>('offers');
  if (emojiOffered.length) keptEmoji.current = emojiOffered;
  const offersShown = usePresence(offered.length > 0 || emojiOffered.length > 0, { kind: 'pop', origin: 'bottom left' });
  const kept = useRef(offered);
  if (offered.length) kept.current = offered;
  const picker = useRef<HTMLInputElement>(null);
  const fittedTo = useRef(-1);

  // Thumbnails are let go when the composer goes.
  useEffect(() => () => attached.forEach((one) => one.url && URL.revokeObjectURL(one.url)), []);

  const letters = useRef<HTMLSpanElement>(null);
  // The hint's tip is for reading it, never for writing: none once the box has been pressed or written in, or where the
  // app gives it the keyboard, until the keyboard leaves. Only Tab brings the keyboard and the tip together.
  const quiet = useRef(false);
  const tabbed = useRef(false);
  useEffect(() => {
    const key = (event: KeyboardEvent) => (tabbed.current = event.type === 'keydown' && event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey);
    const press = () => (tabbed.current = false);
    window.addEventListener('keydown', key, true);
    window.addEventListener('keyup', key, true);
    window.addEventListener('pointerdown', press, true);
    return () => {
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('keyup', key, true);
      window.removeEventListener('pointerdown', press, true);
    };
  }, []);
  const hush = (on: boolean) => {
    quiet.current = on;
    const area = field.current;
    if (area && !area.value) fit(area, letters.current, false, on);
  };
  useLayoutEffect(() => {
    const area = field.current;
    if (area && text && document.activeElement === area) quiet.current = true;
    if (area) fit(area, letters.current, fitWay(text.length, fittedTo.current) === 'grown', quiet.current);
    fittedTo.current = text.length;
  }, [text, barred, wide, rows, look, placeholder]);

  // A fixed height hides changes to the type. Watch a line in the same face as well as the
  // field's width. A hidden field reports zero, so showing it again also asks for a fit.
  useLayoutEffect(() => {
    const area = field.current;
    const sample = letters.current;
    if (!area || !sample || typeof ResizeObserver === 'undefined') return;
    let { width, height } = area.getBoundingClientRect();
    let frame = 0;
    const watch = new ResizeObserver((entries) => {
      const next = area.getBoundingClientRect();
      // An empty box's height says how many lines of its hint it holds.
      const changed = next.width !== width || (!area.value && next.height !== height) || entries.some((entry) => entry.target === sample);
      ({ width, height } = next);
      // Writing during delivery could resize another watched box in the same round.
      if (changed && width && !frame) frame = requestAnimationFrame(() => {
        frame = 0;
        fit(area, sample, false, quiet.current);
      });
    });
    watch.observe(area, { box: 'border-box' });
    watch.observe(sample);
    return () => {
      watch.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [barred]);

  // In glass, the letters on the line's middle for the font the page has (once, and again when the fonts are in).
  useEffect(() => {
    if (look !== 'glass') return;
    centreLetters();
    void document.fonts?.ready.then(centreLetters);
  }, [look]);

  const attach = (files: File[]) => {
    if (!files.length) return;
    if (noFiles) return setNote(noFiles);
    const at = new Date();
    const named = files.map((file) => (file.name && !/^image\.\w+$/i.test(file.name) ? file : new File([file], pastedName(file.name, file.type, at), { type: file.type })));
    const asked = onFiles?.(named);
    if (asked && typeof (asked as Promise<unknown>).then === 'function') return void (asked as Promise<readonly File[] | null | void>).then((kept) => takeIn(kept === undefined ? named : (kept ?? [])), () => {});
    takeIn(asked === undefined ? named : ((asked as readonly File[] | null) ?? []));
  };
  const takeIn = (named: readonly File[]) => {
    if (!named.length) return;
    keep((was) => [...was, ...named.map((file) => ({ id: next++, file, url: isPicture(file.type) ? URL.createObjectURL(file) : null }))]);
    setNote(null);
  };
  const remove = (id: number) =>
    keep((was) =>
      was.filter((one) => {
        if (one.id === id && one.url) URL.revokeObjectURL(one.url);
        return one.id !== id;
      }),
    );
  const write = (value: string) => {
    written.current = value;
    setText(value);
    onText?.(value);
    setNote(null);
    setRefused(false);
  };

  const ready = (mayBeEmpty || canSend(text, attached)) && !disabled && !busy;
  const secondNow = typeof second === 'function' ? second(text) : (second ?? null);
  // With nothing to send, Send is faint but there (moonglass-136): Tab from the field reaches it, and pressing it gives the
  // field the keyboard. While a send is under way it stays, and does nothing more.
  const idle = !ready && !busy;
  const pressSend = (secondly = false) => {
    // A change still waiting for a word being put together is `send`'s to make first, whatever the box looked like.
    if (ready || settling.waits()) void send(secondly);
    else if (idle) field.current?.focus();
  };
  const send = async (secondly = false) => {
    if (!settling.flush()) return;
    // Read as they are now: the change just made may not be drawn yet.
    const words = written.current;
    const were = filed.current;
    if (!(mayBeEmpty || canSend(words, were)) || disabled || sending.current) return;
    sending.current = true;
    setBusy(true);
    const files = were.map((one) => one.file);
    recalled.current = null;
    if (clearAtOnce) {
      // Cleared at once; the app draws what was sent, faint, until it has arrived (decision 0029).
      keep(() => []);
      write('');
      settling.wrote();
    }
    let answer: void | boolean | string = undefined;
    try {
      answer = await onSend(secondly ? { text: words.trim(), files, second: true } : { text: words.trim(), files });
    } catch (error) {
      answer = error instanceof Error ? error.message : String(error);
    }
    // At once: Send is free, the files go or come back and a refusal is said. The box was not locked meanwhile: what was
    // typed and attached since stays (moonglass-389).
    sending.current = false;
    setBusy(false);
    const refused = answer === false || typeof answer === 'string';
    if (refused) {
      if (clearAtOnce) keep((now) => filesRefused(were, now));
      if (typeof answer === 'string') (setNote(answer), setRefused(true));
    } else {
      if (!clearAtOnce) {
        keep((now) => filesTaken(were, now));
        setNote(null);
        setRefused(false);
      }
      were.forEach((one) => one.url && URL.revokeObjectURL(one.url));
    }
    if (mayTakeBack(room.current)) field.current?.focus();
    // The words: refused, what was cleared comes back before what came since; taken, what was sent leaves.
    const change = (now: Held) => (refused ? (clearAtOnce ? wordsRefused(words, now) : null) : clearAtOnce ? null : wordsTaken(words, now));
    const typed = written.current !== (clearAtOnce ? '' : words);
    settling.settle(typed && change(heldNow(field.current, written.current)) !== null, !refused, () => {
      hold(change(heldNow(field.current, written.current)));
      if (!refused) onTaken?.(written.current.trim() !== '' || filed.current.length > 0);
    });
  };
  // Words changed by an answer, not by `write`, which would take away the sentence a refusal has just said.
  const hold = (next: Held | null) => {
    if (!next) return;
    putHeld(field.current, next);
    settling.wrote();
    written.current = next.text;
    setText(next.text);
    onText?.(next.text);
    setCaret(next.start);
  };
  const putBack = useRef<(words: string, why: string) => void>(() => {});
  putBack.current = (words, why) => {
    setNote(why);
    setRefused(true);
    settling.settle(written.current !== '', false, () => hold(wordsRefused(words, heldNow(field.current, written.current))));
  };
  useLayoutEffect(() => returned?.((words, why) => putBack.current(words, why)), []);
  const take = (offer: Offer) => {
    if (!asked) return;
    const done = completeWith(text, asked.start, caret, offer.insert);
    write(done.text);
    setCaret(done.caret);
    setOfferAt(0);
    placeCaret.current = done.caret;
  };

  // An emoji offered for the name being typed takes its place; one from the picker goes where the caret is.
  const takeEmoji = (chosen: string) => {
    if (!colon) return;
    const done = putEmoji(text, caret, colon.from, chosen);
    write(done.text);
    setCaret(done.caret);
    setOfferAt(0);
    placeCaret.current = done.caret;
    emojiGiven?.onRecent?.([chosen, ...(emojiGiven.recent ?? []).filter((one) => one !== chosen)].slice(0, 24));
  };
  const putIn = (chosen: string) => {
    const area = field.current;
    const at = area ? area.selectionStart : text.length;
    const to = area ? area.selectionEnd : text.length;
    write(text.slice(0, at) + chosen + text.slice(to));
    setCaret(at + chosen.length);
    focusLater(() => area, { then: () => area?.setSelectionRange(at + chosen.length, at + chosen.length) });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (emojiOffered.length && !event.isComposing) {
      const at = Math.min(offerAt, emojiOffered.length - 1);
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        return setOfferAt((at + (event.key === 'ArrowDown' ? 1 : emojiOffered.length - 1)) % emojiOffered.length);
      }
      if ((event.key === 'Enter' && !event.shiftKey) || event.key === 'Tab') {
        event.preventDefault();
        return takeEmoji(emojiOffered[at]!.emoji);
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        return setLetGo(colon!.from);
      }
    }
    // Written with room (Widen), Enter ends a line as anywhere long is written, and Ctrl or ⌘ with it sends.
    if (wide && event.key === 'Enter' && !event.isComposing && !event.shiftKey) {
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        void send();
      }
      return;
    }
    const pressedTool = toolList.length && !event.isComposing ? toolOfPress(event, toolList) : null;
    if (pressedTool) {
      event.preventDefault();
      return useTool(pressedTool);
    }
    // The offers first, while they are shown: ↑ ↓ move, Enter or Tab take one, Esc lets them go.
    if (offered.length && !event.isComposing) {
      const at = Math.min(offerAt, offered.length - 1);
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        return setOfferAt((at + (event.key === 'ArrowDown' ? 1 : offered.length - 1)) % offered.length);
      }
      if ((event.key === 'Enter' && !event.shiftKey) || event.key === 'Tab') {
        event.preventDefault();
        return take(offered[at]!);
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        return setLetGo(asked!.start);
      }
    }
    // What was sent before, by ↑ in the empty field (and ↓ back).
    if (recall && (event.key === 'ArrowUp' || event.key === 'ArrowDown') && !event.shiftKey) {
      const step = recallStep(recall, recalled.current, event.key, text);
      if (step) {
        event.preventDefault();
        recalled.current = step.at;
        write(step.text);
        setCaret(step.text.length);
        placeCaret.current = step.text.length;
        return;
      }
    }
    const does = keyOf(event.key, { shift: event.shiftKey, ctrl: event.ctrlKey, meta: event.metaKey, composing: event.isComposing });
    if (does === 'send') {
      event.preventDefault();
      void send();
    } else if (does === 'blur') {
      event.preventDefault();
      event.stopPropagation();
      if (menu) setMenu(false);
      else field.current?.blur();
    }
  };

  const onPaste = (event: ClipboardEvent) => {
    const clipboard = event.clipboardData;
    if (!clipboard) return;
    const paste = pasteOf({
      files: [...clipboard.files],
      // Read now: what the items hold is gone once the paste has been said.
      items: [...clipboard.items].map((item) => ({ kind: item.kind, file: item.kind === 'file' ? item.getAsFile() : null })),
      html: clipboard.getData('text/html'),
      text: clipboard.getData('text/plain'),
    });
    setNote(pasteSaid(paste));
    if (paste.take === 'files') {
      event.preventDefault();
      attach(paste.files);
    } else if (paste.take === 'inline') {
      const files = paste.sources.flatMap((src) => {
        const data = dataOf(src);
        return data ? [new File([data.bytes as BlobPart], '', { type: data.type })] : [];
      });
      if (!files.length) return;
      event.preventDefault();
      attach(files);
    }
  };

  const attachButton = useRef<HTMLButtonElement>(null);
  const plus = () => (actions.length ? setMenu(!menu) : picker.current?.click());
  // A formatting tool used on what is chosen, the caret or the choice put where the tool says, the keyboard kept.
  const useTool = (tool: FormatTool) => {
    const area = field.current;
    if (!area) return;
    const made = formatWritten({ text, start: area.selectionStart, end: area.selectionEnd }, tool);
    write(made.text);
    focusLater(() => area, { then: () => area.setSelectionRange(made.start, made.end) });
  };
  const hands: ComposerHands = {
    attach,
    insert(words) {
      const area = field.current;
      const at = area ? area.selectionStart : text.length;
      const end = area ? area.selectionEnd : text.length;
      write(text.slice(0, at) + words + text.slice(end));
      focusLater(() => area, { then: () => area?.setSelectionRange(at + words.length, at + words.length) });
    },
  };

  const chips = attached.length > 0 && (
    <ul class="mg-composer-chips" aria-label="Attached">
      {attached.map((one) => (
        <li key={one.id} class="mg-composer-chip" {...tooltip(`${one.file.name} · ${sizeSaid(one.file.size)}`)}>
          {/* A click shows it in the viewer before it is sent (decision 0038). */}
          <button type="button" class="mg-composer-chip-open" aria-label={`View ${one.file.name}`} onClick={() => setViewing(attached.indexOf(one))}>
            {one.url ? <img src={one.url} alt="" /> : <span class="mg-composer-file" aria-hidden="true" />}
            <span class="mg-composer-chip-name">{one.file.name}</span>
            <span class="mg-composer-chip-size">{sizeSaid(one.file.size)}</span>
          </button>
          <button type="button" aria-label={`Remove ${one.file.name}`} {...tooltip('Remove')} onClick={() => remove(one.id)}>
            <svg viewBox="0 0 12 12" aria-hidden="true">
              <path d="M3 3l6 6M9 3l-6 6" />
            </svg>
          </button>
        </li>
      ))}
    </ul>
  );
  // The list kept while it leaves is the kind last offered: emoji for a `:`, else the app's offers.
  const showingEmoji = emojiOffered.length > 0 || (!offered.length && keptEmoji.current.length > 0 && lastOffered.current === 'emoji');
  if (emojiOffered.length) lastOffered.current = 'emoji';
  else if (offered.length) lastOffered.current = 'offers';
  const offersList = offersShown.rendered && (
    <ul {...presenceProps(offersShown, showingEmoji ? 'mg-composer-offers mg-composer-emoji-offers' : 'mg-composer-offers')} id={offersId} role="listbox" aria-label={showingEmoji ? 'Emoji' : asked?.trigger === '/' ? 'Commands' : 'Offered'}>
      {showingEmoji
        ? keptEmoji.current.map((one, index) => (
            <li key={one.emoji} id={`${offersId}-${index}`} role="option" aria-selected={index === Math.min(offerAt, keptEmoji.current.length - 1)} onPointerDown={(event) => event.preventDefault()} onPointerMove={() => setOfferAt(index)} onClick={() => takeEmoji(one.emoji)}>
              <span class="mg-composer-offer-face">
                <EmojiFace item={one} emoji={one.emoji} />
              </span>
              <span class="mg-composer-offer-label">:{shortcodeOf(one)}:</span>
            </li>
          ))
        : kept.current.map((one, index) => (
            <li key={one.id} id={`${offersId}-${index}`} role="option" aria-selected={index === Math.min(offerAt, kept.current.length - 1)} onPointerDown={(event) => event.preventDefault()} onPointerMove={() => setOfferAt(index)} onClick={() => take(one)}>
              <span class="mg-composer-offer-label">{one.label}</span>
              {one.hint && <span class="mg-composer-offer-hint">{one.hint}</span>}
            </li>
          ))}
    </ul>
  );
  const listing = offered.length > 0 || emojiOffered.length > 0;
  const plusButton = (!noFiles || actions.length > 0) && (
    <div class="mg-composer-plus">
      <button
        ref={attachButton}
        type="button"
        class={barred ? 'mg-composer-button mg-composer-attach' : 'mg-composer-button'}
        aria-label={barred ? 'Attach a file' : 'Attach'}
        {...tooltip(barred ? 'Attach a picture, a document, anything. Files can also be dropped here or pasted.' : 'Attach files (drop or paste them here too)')}
        aria-haspopup={actions.length ? 'menu' : undefined}
        aria-expanded={actions.length ? menu : undefined}
        disabled={disabled}
        onClick={plus}
      >
        {barred ? (
          <ClipMark />
        ) : (
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M8 3v10M3 8h10" />
          </svg>
        )}
      </button>
      {menuShown.rendered && (
        <ComposerMenu
          shown={menuShown}
          hands={hands}
          items={[...(noFiles ? [] : [{ id: 'files', label: 'Attach files…', run: () => picker.current?.click() }]), ...actions]}
          done={() => {
            setMenu(false);
            field.current?.focus();
          }}
          back={() => {
            setMenu(false);
            attachButton.current?.focus();
          }}
        />
      )}
    </div>
  );
  const sendButton = end ?? (
    <button type="button" class="mg-composer-button mg-composer-send" aria-label="Send" {...(idle ? tooltip('Send · write something first') : tooltip('Send', wide ? (mac ? '⌘+Enter' : 'Ctrl+Enter') : 'Enter'))} disabled={disabled} aria-disabled={!ready || undefined} aria-busy={busy || undefined} onMouseDown={(event) => event.preventDefault()} onClick={() => pressSend()}>
      <svg viewBox="0 0 18 18" aria-hidden="true">
        <path d="M2.6 15.2 16 9 2.6 2.8l2 6.2zM4.6 9H10" />
      </svg>
    </button>
  );
  const sample = <span ref={letters} class="mg-composer-letters" aria-hidden="true">Mi0gy</span>;
  const textField = (
    <textarea
      ref={field}
      class="mg-composer-field"
      spellcheck={spellcheck}
      rows={1}
      style={barred ? undefined : { maxHeight: look === 'glass' ? `calc(${rows * GLASS_LINE}px * var(--mg-tall) + 12px)` : `${rows * 1.5 + 1}em` }}
      value={text}
      placeholder={placeholder}
      aria-label={label}
      disabled={disabled}
      aria-autocomplete={offers || emojiGiven ? 'list' : undefined}
      aria-controls={listing ? offersId : undefined}
      aria-activedescendant={listing ? `${offersId}-${Math.min(offerAt, (emojiOffered.length || offered.length) - 1)}` : undefined}
      onInput={(event) => {
        const area = event.currentTarget;
        // A name closed with its colon (`:thumbs_up:`) is its emoji at once.
        const whole = emojiGiven && area.selectionStart === area.selectionEnd ? shortcodeWhole(emojiItems, area.value, area.selectionStart) : null;
        if (whole) {
          const done = { text: area.value.slice(0, whole.from) + whole.emoji + area.value.slice(area.selectionStart), caret: whole.from + whole.emoji.length };
          write(done.text);
          setCaret(done.caret);
          placeCaret.current = done.caret;
          return;
        }
        write(area.value);
        setCaret(area.selectionStart ?? area.value.length);
        setOfferAt(0);
        if (letGo !== null && !triggerAt(area.value, area.selectionStart ?? 0, triggers) && !colonTyping(area.value, area.selectionStart ?? 0)) setLetGo(null);
      }}
      onKeyUp={(event) => (event.key === 'ArrowLeft' || event.key === 'ArrowRight' || event.key === 'Home' || event.key === 'End') && setCaret(event.currentTarget.selectionStart ?? 0)}
      onClick={(event) => setCaret(event.currentTarget.selectionStart ?? 0)}
      onKeyDown={onKeyDown}
      // Heard before `focusin`, which is where the tips look for a tip.
      onFocus={() => hush(!tabbed.current)}
      onPointerDown={(event) => document.activeElement === event.currentTarget && hush(true)}
      // A window left and come back to leaves the field the page's focused element: the keyboard has not left it.
      onBlur={(event) => document.activeElement !== event.currentTarget && hush(false)}
      onPaste={onPaste}
      {...settling.on}
    />
  );
  const noteLine = note && (
    <p class={`mg-composer-note${refused ? ' is-refusal' : ''}`} role={refused ? 'alert' : 'status'}>
      {note}
    </p>
  );

  return (
    <div
      ref={room}
      class="mg-composer"
      data-look={look}
      data-layout={barred ? 'bar' : undefined}
      data-wide={(barred && wide) || undefined}
      data-over={over || undefined}
      data-disabled={disabled || undefined}
      onDragOver={(event) => {
        if (!event.dataTransfer?.types.includes('Files')) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={(event) => !(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node) && setOver(false)}
      onDrop={(event) => {
        setOver(false);
        const files = [...(event.dataTransfer?.files ?? [])];
        if (!files.length) return;
        event.preventDefault();
        attach(files);
      }}
    >
      <Viewer items={attached.map((one) => ({ name: one.file.name, type: one.file.type, size: one.file.size, file: one.file }))} at={viewing ?? 0} open={viewing !== null && viewing < attached.length} onAt={setViewing} onClose={() => setViewing(null)} />
      {barred ? (
        <div class="mg-composer-box">
          {chips}
          {offersList}
          <ComposerBar
            room={room}
            has={barHas(toolList, { emoji: Boolean(emojiGiven), widen: Boolean(onWide), discuss: Boolean(secondNow) })}
            tools={toolList}
            use={useTool}
            attach={plusButton}
            send={sendButton}
            emoji={emojiGiven ?? undefined}
            onEmoji={putIn}
            wide={wide}
            onWide={onWide}
            wideLabel={wideLabel}
            second={secondNow}
            onSecond={() => pressSend(true)}
            secondReady={ready}
            secondIdle={idle}
            disabled={disabled}
          />
          {sample}
          {textField}
          {noteLine}
        </div>
      ) : (
        <>
          {chips}
          {offersList}
          {toolList.length > 0 && <ComposerTools tools={toolList} use={useTool} disabled={disabled} />}
          <div class="mg-composer-row">
            {plusButton}
            {sample}
            {textField}
            {sendButton}
          </div>
          {noteLine}
        </>
      )}
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        accept={accept}
        aria-label="Files to attach"
        onChange={(event) => {
          attach([...(event.currentTarget.files ?? [])]);
          event.currentTarget.value = '';
          field.current?.focus();
        }}
      />
    </div>
  );
}

// Added words only grow the field. After a reflow it can shrink too. Round up where the
// browser's whole-pixel scrollHeight leaves a fractional line just short. A field made `auto` to be measured keeps the
// room it had, by a margin under it: without it, what stands over the box is taller for that instant and the browser
// scrolls it (moonglass-401).
function fit(area: HTMLTextAreaElement, sample: HTMLElement | null, grown: boolean, quiet: boolean) {
  if (!area.clientWidth) return;
  // A wrapped hint counts towards scrollHeight too. An empty field is still one row.
  if (!area.value) {
    area.style.height = '';
    area.removeAttribute('data-full');
    if (sample) fitHint(area, sample, quiet);
    return;
  }
  area.removeAttribute('data-tip');
  const top = area.scrollTop;
  const margin = area.style.marginBottom;
  if (!grown) {
    // Both read before anything is changed, and nothing read between the two writes: a read there lays the page out.
    const room = area.offsetHeight + parseFloat(getComputedStyle(area).marginBottom);
    area.style.height = 'auto';
    area.style.marginBottom = `${room}px`;
  }
  if (!grown || area.scrollHeight > area.clientHeight) {
    area.style.height = `${area.scrollHeight}px`;
    const most = parseFloat(getComputedStyle(area).maxHeight);
    if (area.scrollHeight > area.clientHeight && !(area.offsetHeight >= most)) area.style.height = `${area.scrollHeight + 1}px`;
  }
  // Off once the height is settled, and before `data-full`: a field that takes the room left (Widen) is squeezed by it.
  if (!grown) area.style.marginBottom = margin;
  area.toggleAttribute('data-full', area.scrollHeight > area.clientHeight + 1);
  if (!grown) area.scrollTop = top;
}

// An empty box one line tall keeps its hint to that line (data-one, composer.css), and where that cuts it the whole
// hint is its tip, unless the box is `quiet`. The hint is measured in the sample, which is in the field's face and never
// wraps.
function fitHint(area: HTMLTextAreaElement, sample: HTMLElement, quiet: boolean) {
  const style = getComputedStyle(area);
  const one = area.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) < 2 * parseFloat(style.lineHeight);
  area.toggleAttribute('data-one', one);
  const letters = sample.firstChild as Text;
  const were = letters.data;
  letters.data = area.placeholder;
  const cut = one && sample.offsetWidth > area.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  letters.data = were;
  if (cut && !quiet) area.dataset.tip = area.placeholder;
  else area.removeAttribute('data-tip');
}

function ComposerMenu({ items, done, back, hands, shown }: { items: readonly ComposerAction[]; done: () => void; back: () => void; hands: ComposerHands; shown: Presented }) {
  const list = useRef<HTMLUListElement>(null);
  // Leaving, it is no longer there to be clicked away from (and the field is not taken back from where one clicked);
  // opened again while it leaves, it takes the keyboard again.
  const there = shown.phase !== 'leaving';
  useLayoutEffect(() => {
    if (there) focusOpened(list.current, '[role="menuitem"]');
  }, [there]);
  usePutAway(there, () => list.current, done);
  const onKeyDown = (event: KeyboardEvent) => {
    if (pressedAgain(event, list.current)) return (event.preventDefault(), back());
    const all = [...(list.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: Math.max(at, 0) - 1, Home: 0, End: all.length - 1 }[event.key];
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      back();
    } else if (to !== undefined) {
      event.preventDefault();
      all[(to + all.length) % all.length]?.focus();
    }
  };
  return (
    <ul {...presenceProps(shown, 'mg-composer-menu')} role="menu" aria-label="Attach" ref={list} onKeyDown={onKeyDown}>
      {items.map((item) => (
        <li
          key={item.id}
          role="menuitem"
          tabIndex={-1}
          onClick={() => {
            done();
            void item.run(hands);
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            done();
            void item.run(hands);
          }}
        >
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/**
 * Who is typing, said under a conversation. Who is typing, said as a person would, under a conversation
 * (`typingSaid`); nothing while no one is. `look="line"` keeps a line of its own 16 px tall whether or not anybody
 * types, the words at 11.5 px a shade stronger while somebody does, after three dots swelling in turn (still with
 * calm motion, at flat and where less motion is asked for).
 */
export function Typing({ names, look }: { names: readonly string[]; look?: 'line' }) {
  const said = typingSaid(names);
  return (
    <p class={look ? `mg-typing is-${look}` : 'mg-typing'} role="status" aria-live="polite" data-typing={said ? '' : undefined}>
      {look === 'line' && said && (
        <span class="mg-typing-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      )}
      {said}
    </p>
  );
}

/** A sent message's own line while it is on its way: drawn faint, with "Sending…" (decision 0029). */
export function Sending({ state, children }: { state: 'sending' | 'sent'; children: ComponentChildren }) {
  return (
    <div class="mg-sending" data-state={state} aria-busy={state === 'sending' || undefined}>
      {children}
      {state === 'sending' && <span class="mg-sending-said">Sending…</span>}
    </div>
  );
}
