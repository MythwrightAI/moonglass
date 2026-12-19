// A boxed panel and a status badge (decision 0078, gaps 28 and 29): a box with a head (its title, and what the app puts
// at its right) over lines divided by rules, each a badge, a title in bold over what it says, and a button at the
// right; a badge a word on a soft ground in a tone, with a dot before it or none.
//
//   <Panel title="Setup Guide"><PanelLine badge={<Badge tone="good">done</Badge>} title="Install" said="…" action={…} /></Panel>

import type { ComponentChildren } from 'preact';
import type { SomeoneKind } from '../core/avatar.ts';
import { tooltip } from '../core/tooltip.ts';

export type BadgeTone = 'good' | 'warn' | 'error' | 'neutral';

/** A word on a soft ground in a tone (good, warn, error or neutral), a dot before it unless `dot` is false. */
/**
 * A state as a small label in its tone, such as good, waiting or failed. A state in its tone; `look="words"` says
 * it as words in the tone's ink with no ground or dot (Needs a key, gap 135); `look="stands"` as a dot in its tone before
 * quiet words, as a list says how each of its things stands (idle, working), cut with three dots (moonglass-248).
 * @also status label, severity, chip, state, coloured label
 */
export function Badge({ tone = 'neutral', dot = true, look, children }: { tone?: BadgeTone; dot?: boolean; look?: 'words' | 'stands'; children: ComponentChildren }) {
  return (
    <span class="mg-badge" data-tone={tone} data-dot={dot && look !== 'words' ? '' : undefined} data-look={look}>
      {look === 'stands' ? <span class="mg-badge-words">{children}</span> : children}
    </span>
  );
}

/**
 * A boxed panel with a head: a title, a count, words and buttons, over what it holds. A boxed panel: its head (a
 * title, what it counts beside it, words beside it in the dim ink taking the room as Mythwright's `.panel-head
 * .muted` (gap 272), and what stands at its right) over what it holds. As a part of a page (`look="part"`, gap 113,
 * Mythwright's About): 14 by 16 px in, its parts 10 px apart, the title at 14 px. Inset (`look="inset"`, gap 178,
 * Mythwright's flags): 12 by 14 px in, 8 px apart, the head with no rule under it.
 */
export function Panel({ title, count, said, end, label, look, children }: { title?: ComponentChildren; count?: ComponentChildren; said?: ComponentChildren; end?: ComponentChildren; label?: string; look?: 'part' | 'inset'; children: ComponentChildren }) {
  return (
    <section class="mg-boxed" data-look={look} data-said={said ? '' : undefined} aria-label={label ?? (typeof title === 'string' ? title : undefined)}>
      {(title || end) && (
        <header class="mg-boxed-head">
          {title && <h2 class="mg-boxed-title">{title}</h2>}
          {count !== undefined && count !== null && <span class="mg-boxed-count">{count}</span>}
          {said && <span class="mg-boxed-head-said">{said}</span>}
          {end && <span class="mg-boxed-end">{end}</span>}
        </header>
      )}
      {children}
    </section>
  );
}

/**
 * A page laid out as a document, with a head of its title, for what is not Markdown. A page laid as a document that
 * is not Markdown (gap 115, Mythwright's extension page): on the published page's ground, in its column and type
 * (`Prose look="page"`'s), a head of its title at 32 px with what the app puts beside it (words, a badge, buttons),
 * over the app's own body, its parts 12 px apart.
 */
export function DocumentPage({ title, aside, label, children }: { title: ComponentChildren; aside?: ComponentChildren; label?: string; children: ComponentChildren }) {
  return (
    <div class="mg-prose mg-document" data-look="page" role="document" aria-label={label ?? (typeof title === 'string' ? title : undefined)}>
      <div class="mg-prose-sheet">
        <header class="mg-document-head">
          <h1>{title}</h1>
          {aside && <span class="mg-document-aside">{aside}</span>}
        </header>
        <div class="mg-document-body">{children}</div>
      </div>
    </div>
  );
}

export interface PanelLineProps {
  badge?: ComponentChildren;
  title: ComponentChildren;
  /** What it says under its title; in a `member-box` a list is a line for each, what is nothing left out. */
  said?: ComponentChildren;
  /** An act of the app's at the right, its own button though the whole box is pressed. */
  action?: ComponentChildren;
  look?: 'list' | 'member' | 'member-box';
  /** What somebody is (`member-box`): an agent's name in the agent ink, a bot's in the info ink. */
  kind?: SomeoneKind;
  /** What it is, in the faint ink at the right of its name (`member-box`). */
  what?: ComponentChildren;
  /** How it stands, a dot before its name (`member-box`), said in words to whoever cannot tell its tone. */
  stands?: { tone: BadgeTone; says: string };
  /** Opens it: the whole box is pressed, or Enter or Space on its name (`member-box`). */
  onOpen?: () => void;
}

/**
 * A line of a panel: a badge, its title over a few words, and an act at the right. A line of a panel: a badge, its
 * title in bold over what it says, and an action at the right. `look="member"` (gap 168, Mythwright's card
 * members): a box of its own on the page's ground, 6 by 8 px in, what it says at 11.5 px in the faint ink, lines 4
 * px apart. `look="member-box"` (moonglass-194, Mythwright's members of a channel): a box with a line round it and the
 * face 30 px, how an agent stands before its name, what it is at the right, a line under the name for each thing said
 * (`said` a list); the whole box pressed with `onOpen`, an `action` in it still its own button.
 * @helper
 */
export function PanelLine({ badge, title, said, action, look, kind, what, stands, onOpen }: PanelLineProps) {
  if (look === 'member-box') {
    const lines = (Array.isArray(said) ? said : [said]).filter((one) => one !== null && one !== undefined && typeof one !== 'boolean' && one !== '');
    const name = (
      <>
        {stands && <span class="mg-boxed-stands" data-tone={stands.tone} role="img" aria-label={stands.says} {...tooltip(stands.says)} />}
        {title}
      </>
    );
    return (
      <div class="mg-boxed-line" data-look={look} data-kind={kind === 'agent' || kind === 'bot' ? kind : undefined}>
        {badge}
        <div class="mg-boxed-words">
          <div class="mg-boxed-line-head">
            <div class="mg-boxed-line-title">
              {onOpen ? (
                <button type="button" class="mg-boxed-open" onClick={onOpen}>
                  {name}
                </button>
              ) : (
                name
              )}
            </div>
            {what && <span class="mg-boxed-what">{what}</span>}
          </div>
          {lines.map((one, at) => (
            <div key={at} class="mg-boxed-said">
              {one}
            </div>
          ))}
        </div>
        {action && <span class="mg-boxed-action">{action}</span>}
      </div>
    );
  }
  return (
    <div class="mg-boxed-line" data-look={look}>
      {badge}
      <div class="mg-boxed-words">
        <div class="mg-boxed-line-title">{title}</div>
        {said && <div class="mg-boxed-said">{said}</div>}
      </div>
      {action && <span class="mg-boxed-action">{action}</span>}
    </div>
  );
}

/**
 * A small heading in capitals over a part of a panel. A part's small heading in capitals (gap 132, Mythwright's
 * `h3` and `.layout-heading`): 11 px at 650 with a little room between its letters, in the faint ink; `size`
 * another size in px (Mythwright's card Times is headed at 13), `ink` the dim ink or the text's.
 */
export function SmallHeading({ level = 3, size, ink = 'faint', class: own, part, children }: { level?: 2 | 3 | 4 | 5 | 6; size?: number; ink?: 'faint' | 'dim' | 'text'; /** A class of the app's, for the room it gives the heading in its part (gap 161). */ class?: string; /** The part it heads, as `data-part`, for the app's rules and checks. */ part?: string; children: ComponentChildren }) {
  const Heading = `h${level}` as 'h3';
  return (
    <Heading class={own ? `mg-small-heading ${own}` : 'mg-small-heading'} data-part={part} data-ink={ink} style={size ? { '--mg-small-heading-size': `${size}px` } : undefined}>
      {children}
    </Heading>
  );
}
