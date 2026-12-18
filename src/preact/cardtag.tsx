// A tag that stands for a card or any thing with a number (moonglass-235): its number faint before its title and the column it
// is in faint after it, in the go ink where it is done. A title longer than the room ends in three dots and the rest stays
// whole. Pressed or by Enter it opens what it names, where the app says so; its × takes it off. The same in a `TagBox` that has
// a `face` for each of its tags, in a message and on a page.
//
//   <CardTag face={{ before: '127', title: 'A guard on changing the key', after: 'Ready' }} onOpen={() => openCard(127)} />
//   <TagBox label="Children" tags={ids} onChange={setIds} all={cardIds} face={(id) => cards.get(id)} />

import type { TagFace } from '../core/cardtag.ts';
import { faceSaid } from '../core/cardtag.ts';
import { tooltip } from '../core/tooltip.ts';

/** A tag's three parts, as it and the lines it is chosen from draw them. */
export function FaceParts({ face }: { face: TagFace }) {
  return (
    <>
      {face.before && <span class="mg-card-tag-before">{face.before}</span>}
      <span class="mg-card-tag-title">{face.title}</span>
      {face.after && (
        <span class="mg-card-tag-after" data-tone={face.tone}>
          {face.after}
        </span>
      )}
    </>
  );
}

/**
 * A card or another numbered thing as a tag: its number, its title and where it stands, as a `TagBox` with a `face` draws each.
 * @helper
 * @also ticket chip, issue link
 */
export function CardTag({ face, onOpen, onRemove }: { face: TagFace; onOpen?: () => void; onRemove?: () => void }) {
  const named = faceSaid(face);
  return (
    <span class="mg-card-tag">
      {onOpen ? (
        <button type="button" class="mg-card-tag-words" aria-label={named} {...tooltip(named)} onClick={(event) => (event.stopPropagation(), onOpen())}>
          <FaceParts face={face} />
        </button>
      ) : (
        <span class="mg-card-tag-words" {...tooltip(named)}>
          <FaceParts face={face} />
        </span>
      )}
      {onRemove && (
        <button type="button" class="mg-card-tag-off" aria-label={`Remove ${named}`} onClick={(event) => (event.stopPropagation(), onRemove())}>
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M3 3l6 6M9 3l-6 6" />
          </svg>
        </button>
      )}
    </span>
  );
}
