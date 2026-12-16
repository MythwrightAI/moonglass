// Themes to choose from, each drawn small in its own colours (gaps 145 and 188, decision 0145), as Mythwright's
// Settings lists them: a card a theme, a bar of its colours over its name, what it is and whether it is in use, in groups
// under small headings, the app's acts under each card. The colours a card wears are the app's: the kit's variables it
// names, set on that card alone, so a theme is seen as it is whatever the page wears. Choosing is the app's (`onChoose`).
//
//   <ThemeSamples label="Theme" value={now} onChoose={wear} groups={[{ samples: [{ id, name, says, colours, dots }] }]} />

import type { ComponentChildren, JSX } from 'preact';
import { useRef } from 'preact/hooks';
import { tooltip } from '../core/tooltip.ts';

export interface ThemeSample {
  id: string;
  name: string;
  /** What it is, under its name. */
  says: string;
  /** The kit's variables the card wears (`--mg-bg`, `--mg-text`, …): its own colours, set on the card alone. */
  colours?: Readonly<Record<string, string>>;
  /** The colours in its bar, as CSS colours, left to right. */
  dots?: readonly string[];
  /** The app's acts under its card (Save as a file, Withdraw). */
  acts?: readonly { label: string; run: () => void; tip?: string }[];
}

export interface ThemeGroup {
  /** The group's small heading; none for the first, the themes that ship. */
  heading?: string;
  samples: readonly ThemeSample[];
}

export interface ThemeSamplesProps {
  label: string;
  groups: readonly ThemeGroup[];
  /** The theme in use. */
  value: string;
  onChoose: (id: string) => void;
  /** What a card says it is: in use, or to be used. */
  words?: { used: string; use: string };
  /** What the app puts after the groups (a theme of one's own begun, one read from a file). */
  children?: ComponentChildren;
}

/**
 * Themes to choose from, each a small card in its own colours.
 * @also dark mode, skins, appearance
 */
export function ThemeSamples({ label, groups, value, onChoose, words = { used: 'In use', use: 'Use it' }, children }: ThemeSamplesProps): JSX.Element {
  const holder = useRef<HTMLDivElement>(null);
  // The arrows go along the cards in their order through the groups; Enter and Space choose, as any button.
  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    const cards = [...(holder.current?.querySelectorAll<HTMLElement>('.mg-theme-sample') ?? [])];
    const at = cards.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    const to = step ? (at + step + cards.length) % cards.length : event.key === 'Home' ? 0 : event.key === 'End' ? cards.length - 1 : -1;
    if (to < 0) return;
    event.preventDefault();
    cards[to]!.focus();
  };
  // One stop of Tab: the theme in use, or the first where none of these is.
  const stop = groups.some((group) => group.samples.some((one) => one.id === value)) ? value : groups[0]?.samples[0]?.id;
  const card = (one: ThemeSample) => (
    <div key={one.id} class="mg-theme-made" data-theme-sample={one.id}>
      <button type="button" class="mg-theme-sample" role="radio" aria-checked={one.id === value} tabIndex={one.id === stop ? 0 : -1} style={one.colours as Record<string, string> | undefined} onClick={() => onChoose(one.id)}>
        <span class="mg-theme-bar" aria-hidden="true">
          {(one.dots ?? []).map((colour, i) => (
            <i key={i} style={{ background: colour }} />
          ))}
        </span>
        <span class="mg-theme-body">
          <strong class="mg-theme-name">{one.name}</strong>
          <span class="mg-theme-says">{one.says}</span>
          <em class="mg-theme-used">{one.id === value ? words.used : words.use}</em>
        </span>
      </button>
      {one.acts?.length ? (
        <span class="mg-theme-acts">
          {one.acts.map((act) => (
            <button key={act.label} type="button" class="mg-theme-act" aria-label={`${act.label}: ${one.name}`} onClick={act.run} {...(act.tip ? tooltip(act.tip) : {})}>
              {act.label}
            </button>
          ))}
        </span>
      ) : null}
    </div>
  );
  return (
    <div ref={holder} class="mg-theme-groups" role="radiogroup" aria-label={label} onKeyDown={onKeyDown}>
      {groups.map((group, i) => {
        const cards = <div class="mg-theme-samples">{group.samples.map(card)}</div>;
        return group.heading ? (
          <section key={group.heading} class="mg-theme-group" aria-label={group.heading}>
            <h3 class="mg-theme-heading">{group.heading}</h3>
            {cards}
          </section>
        ) : (
          <div key={`group-${i}`} class="mg-theme-group">
            {cards}
          </div>
        );
      })}
      {children}
    </div>
  );
}
