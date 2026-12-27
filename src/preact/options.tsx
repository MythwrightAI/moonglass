// A choice's options as Mythwright's Edit properties lists them (gap 104): one list, a row an option drawn as a tag in
// its colour, a grip at its left to drag it into another place (or Alt and an arrow on the grip), its colour and what it
// means opened from a swatch beside it, Rename and Remove at its right, and a box at the foot to add one. Every change
// is the app's to answer: nothing, or a sentence that refuses it, said under the list in the error ink.
//
//   <OptionsList label="Status" options={[{ name: 'Open', colour: 'blue' }]} colours={colours} edits
//     onOrder={(names) => api.order(names)} onAdd={(name) => api.add(name)} onRename={…} onRemove={…} onColour={…} onAbout={…} />

import { replaceText, useTextChange } from './textchange.ts';
import { useSentText } from './savedtext.ts';
import { ask as answerOf } from '../core/cells.ts';
import { focusLater } from '../core/keyboard.ts';
import { useRef, useState } from 'preact/hooks';
import { moveItem, reorderKey } from '../core/drag.ts';
import type { ChoiceOption, OptionColour } from '../core/options.ts';
import { optionRenamed, optionTone, optionTyped, TONE_COLOURS } from '../core/options.ts';
import { tooltip } from '../core/tooltip.ts';
import { Pill } from './shell.tsx';

/** What a change is answered with: nothing where it is done, or a sentence that refuses it. */
type Answered = void | string | null | Promise<void | string | null>;

export interface OptionsListProps {
  /** What the choice is called ("Status"): the list says what it offers. */
  label: string;
  options: readonly ChoiceOption[];
  /** The colours an option may wear, the app's names for the kit's tones; the kit's nine where none are given. */
  colours?: readonly OptionColour[];
  /** Options may be added, renamed and removed; without it only their order and colours change. */
  edits?: boolean;
  onOrder: (names: string[]) => Answered;
  onAdd?: (name: string) => Answered;
  onRename?: (from: string, to: string) => Answered;
  onRemove?: (name: string) => Answered;
  /** A colour chosen for an option (an id of `colours`). */
  onColour?: (name: string, colour: string) => Answered;
  /** What an option means, written beside its colour. */
  onAbout?: (name: string, about: string) => Answered;
}

const Mark = ({ d }: { d: string }) => (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const RENAME = 'M10.5 3.5l2 2-7 7H3.5v-2zM9 5l2 2';
const REMOVE = 'M4 4l8 8M12 4l-8 8';

/**
 * The options of a choice field edited: named, coloured, put in order, added and taken away. Used for one field after
 * another in one place, it takes a `key` of the field.
 * @also reorder, statuses, categories, choices of a field
 */
export function OptionsList({ label, options, colours = TONE_COLOURS, edits = false, onOrder, onAdd, onRename, onRemove, onColour, onAbout }: OptionsListProps) {
  const [carried, setCarried] = useState<{ order: string[]; at: number } | null>(null);
  const [renaming, setRenaming] = useState<{ from: string; to: string } | null>(null);
  const [colouring, setColouring] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [refused, setRefused] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const answered = useRef(false);
  const names = options.map((one) => one.name);
  const shown = carried ? carried.order.map((name) => options.find((one) => one.name === name)!) : options;
  const ask = async (answer: Answered) => {
    const said = await answer;
    const why = typeof said === 'string' && said ? said : null;
    setRefused(why);
    return why;
  };
  const grip = (name: string) => list.current?.querySelector<HTMLElement>(`[data-option="${CSS.escape(name)}"] .mg-option-grip`);

  // A grip dragged: the row follows the pointer a row at a time, the order asked for once it is let go.
  const drag = (event: PointerEvent, from: number) => {
    const handle = event.currentTarget as HTMLElement;
    const rows = list.current;
    if (!rows || options.length < 2) return;
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    let at = from;
    let order = names;
    setCarried({ order, at });
    const onMove = (now: PointerEvent) => {
      const height = rows.querySelector<HTMLElement>('.mg-option')?.getBoundingClientRect().height || 1;
      const to = Math.max(0, Math.min(order.length - 1, Math.floor((now.clientY - rows.getBoundingClientRect().top + rows.scrollTop) / height)));
      if (to === at) return;
      order = moveItem(order, at, to);
      at = to;
      setCarried({ order, at });
    };
    const onUp = () => {
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onUp);
      handle.removeEventListener('pointercancel', onUp);
      setCarried(null);
      if (order.join('\n') !== names.join('\n')) void ask(onOrder(order));
    };
    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onUp);
  };
  const add = () => {
    const name = optionTyped(options, typed);
    setTyped('');
    if (name && onAdd) void ask(onAdd(name));
  };
  const rename = () => {
    if (!renaming || answered.current) return;
    answered.current = true;
    const to = optionRenamed(options, renaming.from, renaming.to);
    const from = renaming.from;
    setRenaming(null);
    if (to && onRename) void ask(onRename(from, to));
    focusLater(() => list.current?.querySelector<HTMLElement>(`[data-option="${CSS.escape(to ?? from)}"] .mg-option-rename`));
  };

  const coloured = colouring === null ? null : options.find((one) => one.name === colouring);
  // News of what the About itself sent leaves what was typed since (moonglass-383).
  const says = (words: string) => about.ref.current?.value.trim() === words;
  const sent = useSentText(coloured?.about ?? '', says);
  const about = useTextChange<HTMLTextAreaElement>(coloured?.about ?? '', true, (next) => sent.hear(next).write);
  if (coloured) {
    const back = () => {
      const name = coloured.name;
      setColouring(null);
      focusLater(() => list.current?.querySelector<HTMLElement>(`[data-option="${CSS.escape(name)}"] .mg-option-colour`));
    };
    return (
      <div class="mg-options" onKeyDown={(event) => !event.isComposing && event.key === 'Escape' && (event.preventDefault(), event.stopPropagation(), back())}>
        <button type="button" class="mg-options-back" onClick={back}>
          ‹ All options
        </button>
        {onAbout && (
          <label class="mg-options-about">
            <span class="mg-options-head">About {coloured.name}</span>
            <textarea
              spellcheck={false}
              class="mg-options-means"
              rows={2}
              placeholder="What it means"
              aria-label={`What ${coloured.name} means`}
              {...about}
              onChange={async (event) => {
                const box = event.currentTarget;
                const words = box.value.trim();
                if (words === sent.latest()) return;
                const answered = sent.send(words);
                const { why } = await answerOf(async () => (await onAbout(coloured.name, words)) || undefined);
                const done = answered(why !== undefined);
                if (done.write !== null) replaceText(box, done.write);
                if (!done.newest) return;
                setRefused(why ?? null);
                if (why !== undefined && box.value.trim() === words) replaceText(box, sent.latest());
              }}
            />
          </label>
        )}
        <div class="mg-options-colours" role="radiogroup" aria-label={`Colour of ${coloured.name}`}>
          <div class="mg-options-head" aria-hidden="true">
            Colour of {coloured.name}
          </div>
          {colours.map((one) => {
            const chosen = optionTone(coloured, colours) === one.tone && (coloured.colour === undefined || coloured.colour === one.id);
            return (
              <button
                key={one.id}
                type="button"
                role="radio"
                class="mg-options-colour"
                data-colour={one.id}
                aria-checked={chosen}
                onClick={() => {
                  if (onColour) void ask(onColour(coloured.name, one.id));
                  back();
                }}
              >
                <span class="mg-options-swatch" data-tone={one.tone} aria-hidden="true" />
                {one.name}
              </button>
            );
          })}
        </div>
        {refused && (
          <p class="mg-options-refused" role="alert">
            {refused}
          </p>
        )}
      </div>
    );
  }

  return (
    <div class="mg-options">
      <div ref={list} class="mg-options-list" role="list" aria-label={`What ${label} offers`}>
        {shown.map((one, at) => (
          <div key={one.name} role="listitem" class="mg-option" data-option={one.name} data-carried={carried?.at === at ? 'true' : undefined}>
            <button
              type="button"
              class="mg-option-grip"
              aria-label={`Move ${one.name}`}
              {...tooltip('Drag to put it somewhere else in the order; or Alt and an arrow')}
              disabled={options.length < 2}
              onPointerDown={(event) => drag(event, at)}
              onKeyDown={(event) => {
                const to = event.altKey ? reorderKey(at, options.length, event.key) : null;
                if (to === null) return;
                event.preventDefault();
                event.stopPropagation();
                void ask(onOrder(moveItem(names, at, to)));
                focusLater(() => grip(one.name));
              }}
            >
              ⠿
            </button>
            {renaming?.from === one.name ? (
              <input
                spellcheck={false}
                class="mg-option-word"
                aria-label={`What ${one.name} is called`}
                value={renaming.to}
                ref={(box) => void (box && document.activeElement !== box && box.focus())}
                onInput={(event) => setRenaming({ from: one.name, to: event.currentTarget.value })}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') (event.preventDefault(), rename());
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    answered.current = true;
                    setRenaming(null);
                  }
                }}
                onBlur={rename}
              />
            ) : (
              <span class="mg-option-tag">
                <Pill tag={optionTone(one, colours)} title={one.about}>
                  {one.name}
                </Pill>
              </span>
            )}
            {onColour && renaming?.from !== one.name && (
              <button type="button" class="mg-option-act mg-option-colour" aria-label={`Colour of ${one.name}`} {...tooltip(onAbout ? 'Choose the colour it is drawn in, and say what it means' : 'Choose the colour it is drawn in')} onClick={() => {
                  sent.forget();
                  setColouring(one.name);
                  focusLater(() => (document.querySelector<HTMLElement>('.mg-options-colour[aria-checked="true"]') ?? document.querySelector<HTMLElement>('.mg-options-colour')));
                }}>
                <span class="mg-options-swatch" data-tone={optionTone(one, colours)} aria-hidden="true" />
              </button>
            )}
            {edits && renaming?.from !== one.name && (
              <>
                {onRename && (
                  <button type="button" class="mg-option-act mg-option-rename" aria-label={`Rename ${one.name}`} {...tooltip('Call it something else')} onClick={() => ((answered.current = false), setRenaming({ from: one.name, to: one.name }))}>
                    <Mark d={RENAME} />
                  </button>
                )}
                {onRemove && (
                  <button type="button" class="mg-option-act mg-option-remove" aria-label={`Remove ${one.name}`} {...tooltip('Remove it')} disabled={options.length < 2} onClick={() => void ask(onRemove(one.name))}>
                    <Mark d={REMOVE} />
                  </button>
                )}
              </>
            )}
          </div>
        ))}
      </div>
      {edits && onAdd && (
        <input
          spellcheck={false}
          class="mg-options-add"
          aria-label={`Add something ${label} offers`}
          placeholder="Add an option"
          value={typed}
          onInput={(event) => setTyped(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            event.stopPropagation();
            add();
          }}
          onBlur={add}
        />
      )}
      {refused && (
        <p class="mg-options-refused" role="alert">
          {refused}
        </p>
      )}
    </div>
  );
}
