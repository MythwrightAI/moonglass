// A list of an app's own colours, each with a name and how often it is used (moonglass-450, decision 0236): a line each
// with a grip, the colour as the kit's `Swatch` (one press opens its picker), its name, its uses, Rename and Remove, and a
// box at the foot to add one. A colour is shown as the hand moves (`onShow`) and kept once as its picker closes
// (`onChange`), so that it is one step of Undo. One that is used, or may be, asks before it goes what is to stand in its
// place. What the app gives no handler for is not offered; every change is the app's to answer, with nothing or with a
// sentence that refuses it. What uses a colour holds its id: the app counts, and changes what uses one.
//
//   <SwatchList label="Colours" colours={colours} onShow={(id, value) => show(id, value)} onChange={(id, value) => api.colour(id, value)}
//     onRename={(id, name) => api.rename(id, name)} onAdd={(name, value) => api.add(name, value)} onOrder={(ids) => api.order(ids)}
//     onRemove={(id, instead) => api.remove(id, instead)} chosen={colour} onPress={(id) => paint(id)} />

import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { ask } from '../core/cells.ts';
import type { NamedColour } from '../core/namedcolours.ts';
import { coloursOrdered, knownUses, MIDDLE_GREY, namedColour, nameFree, nameRefused, sameColour } from '../core/namedcolours.ts';
import { tooltip } from '../core/tooltip.ts';
import type { Instead } from './instead.tsx';
import { askInstead } from './instead.tsx';
import { showWhole } from './litseen.ts';
import { LineAct, OrderGrip, useOrdered } from './orderedlines.tsx';
import { Swatch } from './swatch.tsx';

/** What a change is answered with: nothing where it is done, or a sentence that refuses it. */
type Answer = void | string | null | Promise<void | string | null>;

export interface SwatchListProps {
  /** What the colours are ("Colours of the poster"), said to a screen reader. */
  label: string;
  /** The colours in their order. `uses` is null or left out where the app does not know: a dash stands there, never a 0. */
  colours: readonly NamedColour[];
  /** A colour as the hand moves it, to be drawn wherever it is used and not kept yet; after Esc or a refusal the one that stands, never one the app refused. Without it the list alone shows the colour meanwhile. */
  onShow?: (id: string, value: string) => void;
  /** A colour changed, told once as its picker closes, where it is another than it opened with. */
  onChange?: (id: string, value: string) => Answer;
  /** Another name, trimmed: never an empty one or one that is taken, which the list refuses itself. */
  onRename?: (id: string, name: string) => Answer;
  /** One more, with the colour of the one chosen, else a middle grey. */
  onAdd?: (name: string, value: string) => Answer;
  /** All their ids, in the order they are to have. */
  onOrder?: (ids: string[]) => Answer;
  /** One taken away, and what is to stand where it was used: another by its id, the bare colour, or null where nothing uses it. */
  onRemove?: (id: string, instead: Instead | null) => Answer;
  /** One used for what is chosen in the app: its name is then a button. */
  onPress?: (id: string) => void;
  /** The one in use, marked. */
  chosen?: string | null;
  /** Whether a colour may be see-through. */
  alpha?: boolean;
}

/** What of a line may have the keyboard, for it to stay on the same of its line, or of the next once that one is gone. */
const STOPS = ['.mg-option-grip', '.mg-swatch', '.mg-swatchlist-name', '.mg-option-rename', '.mg-option-remove'];

/** A name cut short says itself whole in its tip, measured as it is pointed at or reached. */
function sayWhole(event: Event): void {
  const name = event.currentTarget as HTMLElement;
  if (name.scrollWidth > name.clientWidth) name.setAttribute('data-tip', name.textContent ?? '');
  else name.removeAttribute('data-tip');
}

function Uses({ colour }: { colour: NamedColour }) {
  const uses = knownUses(colour);
  const said = uses === null ? 'Not known' : uses === 0 ? 'Not used' : uses === 1 ? 'Used once' : `Used ${uses} times`;
  return (
    <span class="mg-swatchlist-uses" role="img" aria-label={said} {...tooltip(said)}>
      {uses ?? '–'}
    </span>
  );
}

/**
 * An app's named colours, each with how often it is used: changed in one place, renamed, added, put in order and taken away.
 * What uses one holds its id, so that it follows. Used for one set of colours after another in one place, it takes a `key` of the set.
 * @also named colours, swatches, palette, global colours, document colours, brand colours, colour styles, colour library, color, reorder
 */
export function SwatchList({ label, colours, onShow, onChange, onRename, onAdd, onOrder, onRemove, onPress, chosen = null, alpha = false }: SwatchListProps) {
  const list = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLInputElement>(null);
  const word = useRef<HTMLInputElement>(null);
  const [renaming, setRenaming] = useState<{ id: string; to: string } | null>(null);
  const [typed, setTyped] = useState('');
  const [refused, setRefused] = useState<string | null>(null);
  // Colours the app does not show yet: moved by hand without `onShow`, or kept and not answered.
  const [moved, setMoved] = useState<ReadonlyMap<string, string>>(new Map());
  // An order asked for and not answered yet: a next one is made from it.
  const [asking, setAsking] = useState<string[] | null>(null);
  const turns = useRef({ all: 0, order: 0 });
  // The colours the hand is moving, which a late answer leaves alone until their picker closes.
  const inHand = useRef(new Set<string>());
  // For each colour from its first change that is not answered yet: what the app kept last, what is still out, in the order
  // it was sent, and what was shown last.
  const changes = useRef(new Map<string, { kept: string; out: { value: string }[]; shown: string }>());
  const showing = useRef(onShow);
  showing.current = onShow;
  const going = useRef(new Set<string>());
  const now = useRef(colours);
  now.current = colours;

  /** Asks the app. A refusal is always said; a change that is done takes away only what was said before it was asked. */
  const put = async (change: () => Answer): Promise<string | null> => {
    const mine = ++turns.current.all;
    const { ok, why } = await ask(async () => (await change()) || undefined);
    if (!ok) setRefused(why!);
    else if (mine === turns.current.all) setRefused(null);
    return ok ? null : why!;
  };

  const show = (id: string, value: string) => {
    const change = changes.current.get(id);
    if (change) change.shown = value;
    if (showing.current) showing.current(id, value);
    else setMoved((was) => new Map(was).set(id, value));
  };
  /**
   * Shows what stands once the hand is off a colour: the last one sent that is not answered yet, else the last the app kept,
   * and never one it refused meanwhile. `closes`: its picker closes now, though it is still drawn.
   */
  const settle = (id: string, closes = false) => {
    if (inHand.current.has(id)) return;
    const change = changes.current.get(id);
    const out = change?.out.at(-1);
    const stands = out?.value ?? change?.kept;
    if (stands !== undefined && (showing.current ? !sameColour(change!.shown, stands) : out)) show(id, stands);
    if (out) return;
    setMoved((was) => (was.has(id) ? new Map([...was].filter(([one]) => one !== id)) : was));
    // Open again, its picker would put back what it opened with: what the app kept is held until it closes.
    const open = !closes && list.current?.querySelector(`[data-option="${CSS.escape(id)}"] .mg-swatch[aria-expanded="true"]`);
    if (!open) changes.current.delete(id);
  };
  const keep = async (id: string, value: string, before: string) => {
    inHand.current.delete(id);
    if (sameColour(value, before)) return settle(id, true);
    const change = changes.current.get(id) ?? { kept: before, out: [], shown: value };
    changes.current.set(id, change);
    const sent = { value };
    change.out.push(sent);
    const refusal = await put(() => onChange!(id, value));
    change.out = change.out.filter((one) => one !== sent);
    if (refusal === null) change.kept = value;
    settle(id);
  };

  const standing = asking ? coloursOrdered(colours, asking) : colours;
  const ids = standing.map((one) => one.id);
  const order = async (next: string[]) => {
    const mine = ++turns.current.order;
    setAsking(next);
    await put(() => onOrder!(next));
    if (mine === turns.current.order) setAsking(null);
  };
  const ordered = useOrdered(list, ids, (next) => void order(next), true);
  const shown = ordered.order ? coloursOrdered(colours, ordered.order) : standing;
  const valueOf = (one: NamedColour) => moved.get(one.id) ?? one.value;

  // Whether a name is being written still: the box tells that it is left as it is taken off the page, too.
  const writing = useRef(false);
  const rename = (entered: boolean) => {
    if (!renaming || !writing.current) return;
    const one = namedColour(now.current, renaming.id);
    const to = renaming.to.trim();
    const why = one && nameRefused(now.current, to, one.id);
    // Refused, the words stay to be put right.
    if (why) return (setRefused(why), entered && word.current?.focus());
    writing.current = false;
    setRenaming(null);
    if (one && to !== one.name) void put(() => onRename!(one.id, to));
    else setRefused(null);
  };
  useLayoutEffect(() => {
    word.current?.focus();
    word.current?.select();
  }, [renaming?.id]);

  // One added is brought into sight once the app has it; words refused are not asked about again as the box is left.
  const added = useRef<string | null>(null);
  const declined = useRef<string | null>(null);
  const add = async (entered: boolean) => {
    const name = typed.trim();
    if (!entered && (!name || name === declined.current)) return;
    const why = nameRefused(now.current, name);
    if (why) return setRefused(why);
    setTyped('');
    added.current = name;
    declined.current = null;
    const begins = namedColour(shown, chosen);
    if ((await put(() => onAdd!(name, begins ? valueOf(begins) : MIDDLE_GREY))) === null) return;
    added.current = null;
    declined.current = name;
    setTyped((words) => words || name);
  };

  const remove = async (colour: NamedColour) => {
    if (going.current.has(colour.id)) return;
    going.current.add(colour.id);
    const unused = knownUses(colour) === 0;
    const instead = unused ? null : await askInstead({ ...colour, value: valueOf(colour) }, shown.filter((one) => one.id !== colour.id).map((one) => ({ ...one, value: valueOf(one) })));
    if (unused || instead) await put(() => onRemove!(colour.id, instead));
    going.current.delete(colour.id);
  };

  // The keyboard stays on the line it is on: where drawing moved that line, or took away what had it, it is given back; where
  // the line itself has gone, the next one has it.
  const active = typeof document === 'undefined' ? null : document.activeElement;
  const line = active && list.current?.contains(active) ? active.closest<HTMLElement>('[data-option]') : null;
  const held = line && { element: active as HTMLElement, id: line.dataset.option!, at: [...list.current!.children].indexOf(line) };
  useLayoutEffect(() => {
    const box = list.current;
    const name = added.current;
    const come = name === null ? null : box?.children[shown.findIndex((one) => !nameFree([one], name))];
    if (box && come instanceof HTMLElement) (added.current = null, showWhole(box, come));
    if (!held || !box || (document.activeElement !== document.body && document.activeElement !== null)) return;
    if (held.element.isConnected) return held.element.focus();
    const lines = [...box.children] as HTMLElement[];
    const to = lines.find((one) => one.dataset.option === held.id) ?? lines[Math.min(held.at, lines.length - 1)];
    const stop = STOPS.find((one) => held.element.closest(one)) ?? (held.element.closest('.mg-option-word') ? '.mg-option-rename' : '.mg-swatch');
    (to?.querySelector<HTMLElement>(`${stop}:not(:disabled)`) ?? to?.querySelector<HTMLElement>('button:not(:disabled)') ?? foot.current)?.focus();
  });

  return (
    <div class="mg-options mg-swatchlist">
      <div ref={list} class="mg-options-list" role="list" aria-label={label}>
        {shown.map((one, at) => (
          <div key={one.id} role="listitem" class="mg-option" data-option={one.id} data-carried={ordered.at === at ? 'true' : undefined} data-chosen={one.id === chosen ? '' : undefined}>
            {onOrder && <OrderGrip name={one.name} at={at} count={shown.length} ordered={ordered} />}
            <Swatch value={valueOf(one)} label={one.name} pressOpens alpha={alpha} picker={Boolean(onChange)} onChange={onChange && ((value) => (inHand.current.add(one.id), show(one.id, value)))} onClosed={(value, before) => void keep(one.id, value, before)} />
            {renaming?.id === one.id ? (
              <input
                ref={word}
                spellcheck={false}
                class="mg-option-word"
                aria-label={`What ${one.name} is called`}
                value={renaming.to}
                onInput={(event) => (setRefused(null), setRenaming({ id: one.id, to: event.currentTarget.value }))}
                onKeyDown={(event) => {
                  if (event.isComposing) return;
                  if (event.key === 'Enter') (event.preventDefault(), rename(true));
                  if (event.key !== 'Escape') return;
                  event.preventDefault();
                  event.stopPropagation();
                  writing.current = false;
                  setRenaming(null);
                  setRefused(null);
                }}
                onBlur={() => rename(false)}
              />
            ) : onPress ? (
              <button type="button" class="mg-swatchlist-name" aria-pressed={one.id === chosen} onPointerOver={sayWhole} onFocus={sayWhole} onClick={() => onPress(one.id)}>
                {one.name}
              </button>
            ) : (
              <span class="mg-swatchlist-name" onPointerOver={sayWhole}>
                {one.name}
              </span>
            )}
            <Uses colour={one} />
            {renaming?.id !== one.id && (
              <>
                {onRename && <LineAct does="rename" name={one.name} onPress={() => ((writing.current = true), setRefused(null), setRenaming({ id: one.id, to: one.name }))} />}
                {onRemove && <LineAct does="remove" name={one.name} onPress={() => void remove(one)} />}
              </>
            )}
          </div>
        ))}
      </div>
      {onAdd && (
        <input
          ref={foot}
          spellcheck={false}
          class="mg-options-add"
          aria-label={`Add to ${label}`}
          placeholder="Add a colour by its name"
          value={typed}
          onInput={(event) => (setRefused(null), setTyped(event.currentTarget.value), (declined.current = null))}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.isComposing) return;
            event.preventDefault();
            event.stopPropagation();
            void add(true);
          }}
          onBlur={() => void add(false)}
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
