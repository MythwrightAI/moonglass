// Links drawn as cards (moonglass-178, decision 0195), pure: which of a page's paragraphs are links alone, which cards
// follow one another as one feed, and what a card does with the addresses it is handed. `Prose` draws what this says
// (`linkCards`), and `LinkCard` holds its addresses and its presses to it.

import type { Inline } from './inline.ts';
import { loadableImage, safeHref } from './inline.ts';
import type { Block } from './markdown.ts';

type Link = Extract<Inline, { kind: 'link' }>;

/** Cards that follow one another, drawn as one feed, each with a key of its own in it. */
export interface CardRun<Card> {
  kind: 'cards';
  cards: { key: string; link: Link; card: Card }[];
}

/**
 * The links of a paragraph that says nothing else: one, or several with a line break between each (two spaces or a
 * backslash at a line's end). Null for any other block. Links side by side, or on lines Markdown joins into one, are words.
 */
export function linksAlone(block: Block): Link[] | null {
  if (block.kind !== 'paragraph') return null;
  const parts = block.children.filter((part) => !(part.kind === 'text' && !part.text.trim()));
  if (parts.length % 2 === 0) return null;
  const links: Link[] = [];
  for (const [at, part] of parts.entries()) {
    if (at % 2 === 1) {
      if (part.kind !== 'break') return null;
    } else if (part.kind === 'link') links.push(part);
    else return null;
  }
  return links;
}

/** Links as a paragraph of their own, a line break between each. */
const asWritten = (links: readonly Link[]): Block => ({ kind: 'paragraph', children: links.flatMap((link, at): Inline[] => (at ? [{ kind: 'break' }, link] : [link])) });

/**
 * A page's blocks with its links alone gathered into runs of cards. `cardOf` is asked each such link; one it answers null,
 * or fails on, stays as it is written in its place and ends the run, as any other block does. A block `others` says is drawn
 * as something else is left alone and never asked about. A block with no card in it is given back as it came.
 */
export function cardRuns<Card>(blocks: readonly Block[], cardOf: (link: Link) => Card | null | undefined, others: (block: Block) => boolean = () => false): (Block | CardRun<Card>)[] {
  const pieces: (Block | CardRun<Card>)[] = [];
  let run: CardRun<Card> | null = null;
  let seen = new Map<string, number>();
  for (const block of blocks) {
    const links = others(block) ? null : linksAlone(block);
    const asked = links?.map((link) => {
      try {
        return { link, card: cardOf(link) ?? null };
      } catch {
        return { link, card: null };
      }
    });
    if (!asked?.some((one) => one.card !== null)) {
      pieces.push(block);
      run = null;
      continue;
    }
    let plain: Link[] = [];
    const keep = () => {
      if (plain.length) pieces.push(asWritten(plain));
      plain = [];
    };
    for (const { link, card } of asked) {
      if (card === null) {
        plain.push(link);
        run = null;
        continue;
      }
      keep();
      if (!run) {
        run = { kind: 'cards', cards: [] };
        seen = new Map();
        pieces.push(run);
      }
      const before = seen.get(link.href) ?? 0;
      seen.set(link.href, before + 1);
      run.cards.push({ key: `${before} ${link.href}`, link, card });
    }
    keep();
  }
  return pieces;
}

/** A card's addresses as it may use them: the one it leads to, and its icon's and picture's, each null where it may not. */
export function cardAddresses(card: { href: string; icon?: string | null; picture?: string | null }): { href: string | null; icon: string | null; picture: string | null } {
  return { href: safeHref(card.href), icon: loadableImage(card.icon || null), picture: loadableImage(card.picture || null) };
}

/** Whether a press is a plain one, the app's to take: with a key held or another button it is the browser's own. */
export function plainPress(press: { button: number; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }): boolean {
  return press.button === 0 && !press.ctrlKey && !press.metaKey && !press.shiftKey && !press.altKey;
}
