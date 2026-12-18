// A picture among an outline's lines (moonglass-217): a square tile of it, its name in a tip and read out, what the app puts at a
// line's end over its corner. Opened, carried and gone to as a line is, by the outline that draws it; a picture that does not
// come is told to it, and the thing is then a line by its name.

import type { ComponentChildren, HTMLAttributes } from 'preact';
import type { OutlineNode } from '../core/outline.ts';
import { statesOf } from '../core/outline.ts';
import { tooltip } from '../core/tooltip.ts';

export interface OutlineTileProps extends HTMLAttributes<HTMLLIElement> {
  node: OutlineNode;
  picture: string;
  level: number;
  lit: boolean;
  carried?: boolean;
  end?: ComponentChildren;
  onLost: (picture: string) => void;
}

/** One tile, an item of the outline's tree. */
export function OutlineTile({ node, picture, level, lit, carried, end, onLost, ...rest }: OutlineTileProps) {
  const states = statesOf(node);
  return (
    <li
      {...rest}
      role="treeitem"
      class={`mg-outline-line mg-outline-tile${carried ? ' mg-outline-dragged' : ''}${states.map((one) => ` is-${one}`).join('')}`}
      data-line={node.id}
      data-state={states.length ? states.join(' ') : undefined}
      aria-label={node.note ? `${node.name}, ${node.note}` : node.name}
      aria-level={level}
      aria-selected={lit}
      {...tooltip(node.name)}
    >
      <img class="mg-outline-picture" src={picture} alt="" loading="lazy" decoding="async" draggable={false} referrerpolicy="no-referrer" onError={() => onLost(picture)} />
      {end && (
        // A press on what the app put there is its own: the picture is neither opened nor carried by it.
        <span class="mg-outline-end" onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()}>
          {end}
        </span>
      )}
    </li>
  );
}
