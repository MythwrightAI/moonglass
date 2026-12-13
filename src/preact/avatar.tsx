// Avatars and the parts made of them (decision 0069): a person or an agent as initials or a picture, in sizes, square by
// the kit's corners or a circle; a stack of them with "+N"; a workspace switcher (a lettered tile, a bold name, the
// app's menu); and a page head (a big title, buttons at its right, the body scrolling under it).

import type { ComponentChildren } from 'preact';
import type { Someone } from '../core/avatar.ts';
import { colourOf, initialsOf, stackOf, stackSaid, tileLetters } from '../core/avatar.ts';
import { tooltip } from '../core/tooltip.ts';

export type AvatarSize = 'small' | 'medium' | 'large';

export interface AvatarProps {
  who: Someone;
  size?: AvatarSize;
  /** A circle; by default the kit's nearly square corners. */
  round?: boolean;
  /** Coloured by the name from the look's eight; by default the look's quiet ground. */
  coloured?: boolean;
  /** The app's own initials, or how it makes them from a name (`firstWordsInitials`); by default `initialsOf`. */
  initials?: string | ((name: string) => string);
}

/** A person or an agent: their picture where the app gives one, else their initials. */
export function Avatar({ who, size = 'medium', round = false, coloured = false, initials }: AvatarProps) {
  const letters = typeof initials === 'string' ? initials : (initials ?? initialsOf)(who.name);
  return (
    <span
      class={`mg-avatar mg-avatar-${size}${round ? ' mg-avatar-round' : ''}`}
      role="img"
      aria-label={who.name}
      data-colour={coloured ? colourOf(who.id) : undefined}
      {...tooltip(who.name)}
    >
      {who.picture ? <img src={who.picture} alt="" draggable={false} /> : letters}
    </span>
  );
}

/** Several avatars overlapping, the last place "+N" where there are more than `most`. */
export function AvatarStack({ people, most = 4, size = 'small', round = true, label, initials }: { people: readonly Someone[]; most?: number; size?: AvatarSize; round?: boolean; label?: string; initials?: (name: string) => string }) {
  const { shown, more } = stackOf(people, most);
  const said = stackSaid(people.map((one) => one.name), most);
  return (
    <span class={`mg-avatars mg-avatars-${size}`} role="group" aria-label={label ? `${label}: ${said}` : said}>
      {shown.map((one) => (
        <Avatar key={one.id} who={one} size={size} round={round} coloured initials={initials} />
      ))}
      {more > 0 && (
        <span class={`mg-avatar mg-avatar-${size} mg-avatar-more${round ? ' mg-avatar-round' : ''}`} aria-hidden="true" {...tooltip(people.slice(people.length - more).map((one) => one.name).join(', '))}>
          +{more}
        </span>
      )}
    </span>
  );
}

/**
 * A workspace switcher: a tile with the workspace's letters, its name in bold, and a chevron; a press (a click, Enter or
 * Space) opens the menu the app registered (`app.menus`, by `menu`), its context the workspace's id, below it. It opens
 * as a menu on an element opens by the keys, so the keyboard goes into it and comes back on Esc.
 */
export function WorkspaceSwitcher({ name, id, menu, picture, tile, letters = 2 }: { name: string; id: string; menu: string; picture?: string; /** The tile's own text. */ tile?: string; /** How many letters the tile takes of the name. */ letters?: 1 | 2 }) {
  return (
    <button
      type="button"
      class="mg-switcher"
      data-menu={menu}
      data-menu-context={id}
      aria-label={`Workspace: ${name}. Switch workspace`}
      aria-haspopup="menu"
      onClick={(event) => {
        const button = event.currentTarget as HTMLElement;
        button.focus();
        button.dispatchEvent(new KeyboardEvent('keydown', { key: 'ContextMenu', bubbles: true, cancelable: true }));
      }}
    >
      <span class="mg-switcher-tile" data-colour={colourOf(id)} aria-hidden="true">
        {picture ? <img src={picture} alt="" draggable={false} /> : (tile ?? tileLetters(name, letters))}
      </span>
      <span class="mg-switcher-name">{name}</span>
      <span class="mg-switcher-chevron" aria-hidden="true" />
    </button>
  );
}

/** A page's head: a big title (and a line under it), the page's buttons at its right; the body scrolls under it. */
export function PageHead({ title, said, actions, children, label }: { title: ComponentChildren; said?: ComponentChildren; actions?: ComponentChildren; children?: ComponentChildren; label?: string }) {
  return (
    <section class="mg-page" aria-label={label}>
      <header class="mg-page-head">
        <div class="mg-page-titles">
          <h1 class="mg-page-title">{title}</h1>
          {said && <p class="mg-page-said">{said}</p>}
        </div>
        {actions && <div class="mg-page-actions">{actions}</div>}
      </header>
      <div class="mg-page-body" tabIndex={0}>
        {children}
      </div>
    </section>
  );
}
