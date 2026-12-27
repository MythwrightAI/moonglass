// A table's keys round a cell being edited (moonglass-383): those its editor hears, and those pressed while it is being
// saved, which wait and are then done in their order, in the next cell once it is open, or in the same one where the app
// refused. Only what is pressed on the table itself or in that cell waits, and only what the table would answer: a box or a
// button the app draws in it keeps its keys, and the app its shortcuts. Esc drops what waits and holds no more for that
// save; a press on the table and the keyboard going elsewhere drop what waits.
import type { RefObject } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { tableAction } from '../core/cells.ts';
import { pressOf, type Binding } from '../core/commands.ts';
import { mac } from './palette.tsx';

export interface CellKeys {
  box: RefObject<HTMLDivElement | null>;
  /** The cell being edited, or null. */
  edit: RefObject<object | null>;
  bindings: () => readonly Binding[];
  /** Does one of the table's commands; whether it did anything. */
  act: (command: string) => boolean;
  /** A character typed on the table, which begins editing the chosen cell. */
  begin: (letter: string) => void;
  /** The words of the open cell, as they are now. */
  write: (text: string) => void;
}

/** What a key that waited does to a line of text: its letter or a removal, and true; a move of the caret, and false. */
function typeInto(input: HTMLInputElement, key: string): boolean {
  const from = input.selectionStart ?? input.value.length;
  const to = input.selectionEnd ?? from;
  if (key.length === 1) input.setRangeText(key, from, to, 'end');
  else if (key === 'Backspace') input.setRangeText('', from === to ? Math.max(0, from - 1) : from, to, 'end');
  else if (key === 'Delete') input.setRangeText('', from, from === to ? from + 1 : to, 'end');
  else {
    const at = { ArrowLeft: from - 1, ArrowRight: to + 1, Home: 0, End: input.value.length }[key];
    if (at !== undefined) input.setSelectionRange(Math.max(0, at), Math.max(0, at));
    return false;
  }
  return true;
}

/** A key that writes or moves the caret, with nothing held but Shift, or with AltGr. */
function plain(event: KeyboardEvent): boolean {
  if ((event.ctrlKey || event.altKey || event.metaKey) && !event.getModifierState('AltGraph')) return false;
  return event.key.length === 1 || /^(Backspace|Delete|ArrowLeft|ArrowRight|Home|End)$/.test(event.key);
}

/**
 * A new row asked of a table and not yet begun (moonglass-388). It may be written in where the table may take the
 * keyboard, or where the keyboard is still where it was as the asking was first looked at: not as it was asked, for a
 * dialog whose button asks and closes it has given the keyboard back only by then.
 */
export function useWantedRow(mayTake: () => boolean) {
  const [wanted, setWanted] = useState(false);
  const had = useRef<Element | null>(null);
  useEffect(() => void (had.current = wanted ? (had.current ?? document.activeElement) : null), [wanted]);
  return { wanted, setWanted, mayWrite: () => mayTake() || document.activeElement === had.current };
}

export function useCellKeys(keys: CellKeys) {
  // The save the keys are held for, or null.
  const saving = useRef<object | null>(null);
  const waits = useRef<KeyboardEvent[]>([]);
  const [turn, setTurn] = useState(0);
  const now = useRef(keys);
  now.current = keys;
  const commandOf = (event: KeyboardEvent, editing: boolean) => {
    const press = pressOf(event);
    return press && tableAction(now.current.bindings(), press, editing, mac);
  };
  const onEditKey = (event: KeyboardEvent): boolean => {
    if (event.isComposing) return false;
    const command = commandOf(event, true);
    return command ? now.current.act(command) : false;
  };
  // The table itself, or the cell being edited or saved.
  const own = (at: EventTarget | null) => {
    const box = now.current.box.current;
    return at === box || (at instanceof Element && Boolean(at.closest('.mg-cell-edit')) && Boolean(box?.contains(at)));
  };
  // One key a draw, so that each finds the table as the one before left it.
  useLayoutEffect(() => {
    if (saving.current) return;
    const event = waits.current.shift();
    if (!event) return;
    const { box, edit, act, begin, write } = now.current;
    if (edit.current) {
      const line = box.current?.querySelector<HTMLInputElement>('input.mg-cell-input[type="text"]');
      if (!onEditKey(event) && line) {
        if (!plain(event)) {
          if (commandOf(event, false) === 'table.pick-all') line.select();
        } else if (typeInto(line, event.key)) write(line.value);
      }
    } else {
      const command = commandOf(event, false);
      if (!(command && act(command)) && plain(event) && event.key.length === 1 && event.key !== ' ') begin(event.key);
    }
    setTurn(turn + 1);
  });
  return {
    onEditKey,
    /** Whether the table may take the keyboard once an answer has come: where it has it still, or nobody does (moonglass-388). */
    mayTake: () => own(document.activeElement) || document.activeElement === document.body,
    /** Holds the keys until the app has answered and `then` has done with the answer. */
    async hold<T>(asking: Promise<T>, then: (answer: T) => void): Promise<void> {
      const mine = (saving.current = {});
      try {
        then(await asking);
      } finally {
        if (saving.current === mine) saving.current = null;
      }
    },
    on: {
      onKeyDownCapture: (event: KeyboardEvent) => {
        if ((!saving.current && !waits.current.length) || event.isComposing || !own(event.target)) return;
        if (event.key !== 'Escape' && !plain(event) && !commandOf(event, true) && !commandOf(event, false)) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.key !== 'Escape') return void waits.current.push(event);
        waits.current = [];
        saving.current = null;
      },
      onPointerDownCapture: () => void (waits.current = []),
      onfocusout: (event: FocusEvent) => {
        if (event.relatedTarget && !own(event.relatedTarget)) waits.current = [];
      },
    },
  };
}
