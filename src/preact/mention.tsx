// A mention as Mythwright's client draws one (moonglass-126, M8; decision 0168): somebody named with `@` (a person, an
// agent) as their name underlined in the strong line's ink, and a page or a card as a chip of its icon and its title on
// the look’s raised grey, its rule in the words’ ink as it is pointed at (0198). Drawn in prose (a `Prose` mark's `draw`) and in a field's words alike. Where the app says what
// it opens, a press, Enter or Space opens it; where it hands a card of who or what it is, the card shows under it while it
// is pointed at or has the keyboard, and Esc puts it away. The kit says nothing of who may see what: the app's card is.
//
//   <MentionChip kind="person" label="@ada" says="Ada, a person" card={<WhoCard … />} />
//   <MentionChip kind="page" label="Paint booths" icon={<img src={siteIcon} alt="" />} onOpen={() => openPage(id)} />

import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { Presence } from './presence.tsx';

/** What is mentioned: somebody (drawn as their name) or a thing (drawn as a chip). */
export type MentionKind = 'person' | 'agent' | 'page' | 'card';
export const MENTION_KINDS: readonly MentionKind[] = ['person', 'agent', 'page', 'card'];

export interface MentionChipProps {
  kind: MentionKind;
  /** The words: as written for somebody (`@ada`), the page's or card's title for a thing. */
  label: string;
  /** Its icon, the app's own (a site's, a card type's), for a page or a card; a plain ring where none is given. */
  icon?: ComponentChildren;
  /** Who or what it is, in words, for whoever cannot see the card (its accessible description and its tip). */
  says?: string;
  /** Opens what it names: a press, Enter or Space. Without it the mention only shows. */
  onOpen?: (event: MouseEvent | KeyboardEvent) => void;
  /** A card of who or what it is, the app's, shown under it while it is pointed at or has the keyboard. */
  card?: ComponentChildren;
}

/** How long a pointer rests on a mention before its card shows. */
export const MENTION_CARD_MS = 350;

/**
 * Somebody or a page named in words, as a chip that opens them and shows a card as it is pointed at.
 * @also tag a person, at mention, link to a page
 */
export function MentionChip({ kind, label, icon, says, onOpen, card }: MentionChipProps) {
  const [showing, setShowing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = useId();
  const somebody = kind === 'person' || kind === 'agent';
  const reachable = Boolean(onOpen || card);
  const later = (show: boolean) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setShowing(show), show ? MENTION_CARD_MS : 120);
  };
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);
  const keys = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && showing) {
      event.preventDefault();
      event.stopPropagation();
      setShowing(false);
    } else if ((event.key === 'Enter' || event.key === ' ') && onOpen) {
      event.preventDefault();
      onOpen(event);
    }
  };
  return (
    <span class="mg-mention-at">
      <span
        class={somebody ? 'mg-mentioned' : 'mg-mention-chip'}
        data-kind={kind}
        role={onOpen ? 'button' : undefined}
        tabIndex={reachable ? 0 : undefined}
        aria-label={says ? `${label}: ${says}` : undefined}
        aria-describedby={card && showing ? id : undefined}
        title={says}
        onClick={(event) => {
          if (!onOpen || event.button !== 0) return;
          event.preventDefault();
          onOpen(event);
        }}
        onKeyDown={keys}
        onMouseEnter={() => card && later(true)}
        onMouseLeave={() => card && later(false)}
        onFocus={() => card && setShowing(true)}
        onBlur={() => card && setShowing(false)}
      >
        {!somebody && (icon !== undefined ? <span class="mg-mention-icon">{icon}</span> : <span class="mg-mention-icon" data-plain aria-hidden="true" />)}
        {somebody ? label : <span class="mg-mention-title">{label}</span>}
      </span>
      {card && (
        <Presence show={showing} kind="pop" origin="top left">
          <span class="mg-mention-card" id={id} role="tooltip" onMouseEnter={() => later(true)} onMouseLeave={() => later(false)}>
            {card}
          </span>
        </Presence>
      )}
    </span>
  );
}
