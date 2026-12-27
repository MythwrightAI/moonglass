// A table's keys round a cell being edited (moonglass-383): those its editor hears, and those pressed while it is being
// saved, which wait and are then done in their order, in the next cell once it is open, or in the same one where the app
// refused. Esc drops what waits, and so do a press on the table and the keyboard going elsewhere.
import type { RefObject } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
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

export function useCellKeys(keys: CellKeys) {
  const saving = useRef(false);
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
  // One key a draw, so that each finds the table as the one before left it.
  useLayoutEffect(() => {
    if (saving.current) return;
    const event = waits.current.shift();
    if (!event) return;
    const { box, edit, act, begin, write } = now.current;
    if (edit.current) {
      const line = box.current?.querySelector<HTMLInputElement>('input.mg-cell-input[type="text"]');
      if (!onEditKey(event) && line && typeInto(line, event.key)) write(line.value);
    } else {
      const command = commandOf(event, false);
      if (!(command && act(command)) && event.key.length === 1 && event.key !== ' ') begin(event.key);
    }
    setTurn(turn + 1);
  });
  return {
    onEditKey,
    /** Holds the keys until the app has answered. */
    async hold<T>(asking: Promise<T>): Promise<T> {
      saving.current = true;
      try {
        return await asking;
      } finally {
        saving.current = false;
      }
    },
    on: {
      onKeyDownCapture: (event: KeyboardEvent) => {
        if ((!saving.current && !waits.current.length) || event.isComposing) return;
        // The browser's chords, function keys and a modifier alone are not the table's to keep.
        if (event.metaKey || (event.ctrlKey && !event.altKey && event.key.length === 1) || /^(F\d+|Shift|Control|Alt|AltGraph|CapsLock)$/.test(event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.key === 'Escape') waits.current = [];
        else waits.current.push(event);
      },
      onPointerDownCapture: () => void (waits.current = []),
      onfocusout: (event: FocusEvent) => {
        if (event.relatedTarget && !now.current.box.current?.contains(event.relatedTarget as Node)) waits.current = [];
      },
    },
  };
}
