// A find box over a grouped list of offers (gap 148), as Mythwright's + of a channel's tools panel opens: the box has the
// keyboard as it opens, the list under it narrowed as words are typed (by the kit, or by the app where it narrows them
// itself), each group under a quiet head, each offer two rows (its title, and where it is in the faint ink) after its
// mark; ↑ and ↓ choose, Enter takes, Esc puts it away. What stands over the box (who a thing is added for) is the app's.
// Put in a `Popover` with the class `mg-find-offers-pop`, 340 px wide, as Mythwright's.
//
//   <Popover open={open} anchor={…} close={…} label="Add a tab" class="mg-find-offers-pop">
//     <FindOffers label="Tabs to add" offers={offers} groups={{ pages: 'Pages' }} onChoose={add} onClose={…} />
//   </Popover>

import type { ComponentChildren } from 'preact';
import { Fragment } from 'preact';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { FoundOffer } from '../core/offers.ts';
import { offersFound, offersGrouped, offerStep } from '../core/offers.ts';
import { focusLater } from '../core/keyboard.ts';
import type { Stands } from '../core/stands.ts';
import { listShows } from '../core/stands.ts';
import { Glyph } from './glyphs.tsx';
import { ListStanding } from './liststanding.tsx';
import { pressed } from './opener.ts';

let made = 0;

export interface FindOffersProps {
  /** What the offers are, said to a screen reader. */
  label: string;
  offers: readonly FoundOffer[];
  /** Each group's head, by its id; a group with none has no head. */
  groups?: Readonly<Record<string, string>>;
  onChoose: (offer: FoundOffer) => void;
  /** Told Esc: the app puts it away and gives the keyboard back. */
  onClose: () => void;
  /** The box's words while it is empty, and its name. */
  placeholder?: string;
  findLabel?: string;
  /** Told what is typed; with `narrowed`, the app narrows the offers itself (what a search finds) and the kit does not. */
  onWords?: (words: string) => void;
  narrowed?: boolean;
  /** What is said where nothing is offered: of the words typed, or of none. */
  none?: (typed: string) => string;
  /** What stands over the box (Mythwright's For me and For everyone). */
  above?: ComponentChildren;
  /**
   * How the offers stand (moonglass-214), and what Try again asks. With nothing said, a box that is offered nothing before
   * a word is typed is taken as still being read.
   */
  stands?: Stands;
  again?: () => void;
}

/**
 * A find box with what it finds listed under it as words are typed, the keyboard going from one into the other.
 * @also search box, autocomplete, suggestions, find a row
 */
export function FindOffers({ label, offers, groups = {}, onChoose, onClose, placeholder = 'Find', findLabel = 'Find', onWords, narrowed = false, none, above, stands, again }: FindOffersProps) {
  const id = useMemo(() => `mg-offers-${++made}`, []);
  const [typed, setTyped] = useState('');
  const [at, setAt] = useState(0);
  // Opened by the pointer nothing is lit until it is pointed at, an arrow pressed or a word typed (moonglass-208).
  const [reached, setReached] = useState(() => pressed()?.by !== 'pointer');
  const goTo = (index: number) => (setReached(true), setAt(index));
  const box = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const all = useMemo(() => offersGrouped(narrowed ? offers : offersFound(offers, typed)), [offers, typed, narrowed]);
  const chosen = reached ? Math.min(at, Math.max(0, all.length - 1)) : -1;
  useLayoutEffect(() => focusLater(() => box.current), []);
  // The one chosen kept in sight as the keys walk.
  useLayoutEffect(() => list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }), [chosen]);
  const shows = listShows(all.length, stands ?? (typed.trim() ? 'here' : undefined));
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      return onClose();
    }
    if (!all.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      goTo(offerStep(all.length, chosen, event.key === 'ArrowDown' ? 1 : -1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (all[chosen]) onChoose(all[chosen]!);
    }
  };
  return (
    <div class="mg-find-offers" onKeyDown={onKey}>
      {above}
      <input
        spellcheck={false}
        ref={box}
        class="mg-input mg-find-offers-box"
        role="combobox"
        aria-expanded="true"
        aria-controls={id}
        aria-activedescendant={all[chosen] ? `${id}-${chosen}` : undefined}
        aria-label={findLabel}
        placeholder={placeholder}
        value={typed}
        onInput={(event) => {
          setTyped(event.currentTarget.value);
          goTo(0);
          onWords?.(event.currentTarget.value);
        }}
      />
      <div class="mg-find-offers-list" id={id} role="listbox" aria-label={label} ref={list}>
        <ListStanding label={label} shows={shows} tall={45} count={4} again={again} />
        {shows.shows === 'empty' && <p class="mg-find-offers-none">{none?.(typed) ?? (typed.trim() ? 'Nothing here is called that.' : 'Nothing to add.')}</p>}
        {all.map((offer, index) => (
          <Fragment key={offer.id}>
            {(index === 0 || all[index - 1]!.group !== offer.group) && groups[offer.group] && (
              <div class="mg-find-offers-head" role="presentation">
                {groups[offer.group]}
              </div>
            )}
            <div
              id={`${id}-${index}`}
              class="mg-find-offer"
              role="option"
              aria-selected={index === chosen}
              data-offer={offer.id}
              onMouseMove={() => index !== chosen && goTo(index)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onChoose(offer)}
            >
              <span class="mg-find-offer-mark" aria-hidden="true">
                {offer.mark && <Glyph name={offer.mark} />}
              </span>
              <span class="mg-find-offer-says">
                <span class="mg-find-offer-title">{offer.title}</span>
                {offer.where && <span class="mg-find-offer-where">{offer.where}</span>}
              </span>
              {offer.hint && <span class="mg-find-offer-where">{offer.hint}</span>}
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}
