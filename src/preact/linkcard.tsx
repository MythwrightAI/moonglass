// A link drawn as a card, and a run of them as a feed (moonglass-178, decision 0195), as Mythwright's pages draw a link
// alone on its line: its headline, what it says, the site with its icon, the day it was written and its picture. The app
// hands over all of it, the addresses of the icon and the picture too: the part fetches nothing about the page. It is one
// real link, opened in a tab of its own; the app may take a plain press or Enter (`onOpen`), and every other press is the
// browser's. For pages, their columns and tabs; a page named among words is a `MentionChip`. `Prose` draws a page's links
// as cards with `linkCards`.
//
//   <LinkCard href={url} title="Kestrel Drives, prices for 2027" site="kestrel.example" icon={icon} picture={picture} />
//   <LinkFeed>{links.map((one) => <LinkCard key={one.href} {...one} />)}</LinkFeed>

import type { ComponentChildren, VNode } from 'preact';
import { toChildArray } from 'preact';
import { useState } from 'preact/hooks';
import { cardAddresses, plainPress } from '../core/linkcards.ts';
import { tooltip } from '../core/tooltip.ts';

export interface LinkCardProps {
  /** Where it leads. One a page may not follow (`safeHref`) is drawn as the same card with no link. */
  href: string;
  /** Its headline: the page's title, or the link's own words where the app has none. Two lines at most. */
  title: string;
  /** What it says in a sentence or two; no room where there is none. */
  summary?: string;
  /** The site's name, or its host. */
  site: string;
  /** The site's icon, an address the page may load; a plain ring where there is none or it fails. */
  icon?: string | null;
  /** The day it was written: as the machine reads it, and as it is said. */
  day?: { iso: string; said: string } | null;
  /** Its picture, an address the page may load; the words take the whole width where there is none or it fails. */
  picture?: string | null;
  /** Why the card has no more to say (the page not read yet, refused), said as it is pointed at. */
  why?: string;
  /** Told a plain press or Enter before the link is followed; true where the app opened it itself. */
  onOpen?: (event: MouseEvent) => boolean | void;
}

/**
 * A link to a page outside, drawn as a card with its headline, its words, its site and its picture.
 * @also link preview, bookmark, unfurl, article card, rich link
 * @not reads the page a link leads to; the app hands over what the card says.
 */
export function LinkCard({ href, title, summary, site, icon, day, picture, why, onOpen }: LinkCardProps) {
  const at = cardAddresses({ href, icon, picture });
  // The addresses that did not load, so another given later is tried.
  const [lost, setLost] = useState<readonly string[]>([]);
  const gone = (src: string) => setLost((now) => (now.includes(src) ? now : [...now, src]));
  const shown = (src: string | null) => (src !== null && !lost.includes(src) ? src : null);
  const iconAt = shown(at.icon);
  const pictureAt = shown(at.picture);
  const inside = (
    <span class="mg-link-card-in">
      <span class="mg-link-card-words">
        <span class="mg-link-card-title">{title}</span>
        {summary && <span class="mg-link-card-summary">{summary}</span>}
        <span class="mg-link-card-foot">
          <span class="mg-link-card-icon" data-plain={iconAt === null ? '' : undefined}>
            {iconAt !== null && <img key={iconAt} src={iconAt} alt="" onError={() => gone(iconAt)} />}
          </span>
          <span class="mg-link-card-site">{site}</span>
          {day && (
            <time class="mg-link-card-day" dateTime={day.iso}>
              {day.said}
            </time>
          )}
        </span>
      </span>
      {pictureAt !== null && (
        <span class="mg-link-card-picture">
          <img key={pictureAt} src={pictureAt} alt="" loading="lazy" onError={() => gone(pictureAt)} />
        </span>
      )}
    </span>
  );
  const said = why ? { ...tooltip(why), 'aria-description': why } : {};
  if (at.href === null) {
    return (
      <span class="mg-link-card" {...said}>
        {inside}
      </span>
    );
  }
  return (
    <a
      class="mg-link-card"
      href={at.href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => {
        if (plainPress(event) && onOpen?.(event)) event.preventDefault();
      }}
      {...said}
    >
      {inside}
    </a>
  );
}

export interface LinkFeedProps {
  /** What the list is called, for whoever reads it by ear. */
  label?: string;
  /** The cards, each an item of the list. */
  children?: ComponentChildren;
}

/**
 * Links one after another as cards, two to a line where there is room, each as tall as the one beside it.
 * @also bookmarks, list of links, reading list, link previews
 */
export function LinkFeed({ label = 'Bookmarks', children }: LinkFeedProps) {
  return (
    <span class="mg-link-feed">
      <span class="mg-link-feed-list" role="list" aria-label={label}>
        {toChildArray(children).map((one, at) => (
          <span key={(one as VNode).key ?? at} class="mg-link-feed-item" role="listitem">
            {one}
          </span>
        ))}
      </span>
    </span>
  );
}
