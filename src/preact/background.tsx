// What an app does in the background (moonglass-139): a quiet mark for the window's foot, there while something runs or
// while it is paused, its dot moving only while something does; pressed, a small panel of what runs and how much of the
// computer it takes, a choice of three with a line under each, how long a pause lasts, and a way to the details. The app
// gives the words and the figures, and does what a choice means (`src/core/background.ts`).
//
//   <BackgroundWork items={running} choice={choice} onChoose={choose} pauses={LENGTHS} pause={pause} onPause={setPause}
//     pausedSaid="Until 4:30 PM" details={{ label: 'Background work…', onPress: openSettings }} />

import { focusLater } from '../core/keyboard.ts';
import { useLayoutEffect, useId, useRef, useState } from 'preact/hooks';
import type { BackgroundChoice, BackgroundItem, ChoiceSaid, PauseLength } from '../core/background.ts';
import { BACKGROUND_CHOICES, CHOICES_SAID, markOf, shareSaid } from '../core/background.ts';
import { Popover } from './fields.tsx';
import { OnBody } from './onbody.tsx';

export interface BackgroundWorkProps {
  items: readonly BackgroundItem[];
  choice: BackgroundChoice;
  onChoose: (choice: BackgroundChoice) => void;
  /** The choices in the app's words. */
  words?: Partial<Record<BackgroundChoice, ChoiceSaid>>;
  /** How long a pause may last, and the one chosen; none where a pause has no end but the person's. */
  pauses?: readonly PauseLength[];
  pause?: string;
  onPause?: (id: string) => void;
  /** While paused, until when: the app's words. */
  pausedSaid?: string;
  /** A way to the whole of it, in the app's settings. */
  details?: { label: string; onPress: () => void };
  /** Keep the mark though nothing runs. */
  always?: boolean;
  label?: string;
}

/**
 * A small mark in the status line while the app works in the background, opening what runs and how to turn it down.
 * @also jobs, sync, tasks running, status bar
 */
export function BackgroundWork({ items, choice, onChoose, words, pauses, pause, onPause, pausedSaid, details, always = false, label = 'Background work' }: BackgroundWorkProps) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // Open, the keyboard is on the choice as it stands.
  useLayoutEffect(() => {
    if (open) focusLater(() => panel.current?.querySelector<HTMLElement>('input:checked'), { still: true, over: true });
  }, [open]);
  const id = useId();
  const mark = markOf(items, choice);
  if (!mark.shown && !always && !open) return null;
  const shut = () => {
    setOpen(false);
    button.current?.focus();
  };
  return (
    <>
      <button ref={button} type="button" class="mg-background-mark" aria-haspopup="dialog" aria-expanded={open} aria-label={`${label}: ${mark.said}`} data-running={mark.running || undefined} data-choice={choice} onClick={() => setOpen(!open)}>
        <span class="mg-background-dot" aria-hidden="true" />
        <span class="mg-background-said">{mark.said}</span>
      </button>
      <OnBody>
        <Popover open={open} anchor={() => button.current} close={() => setOpen(false)} label={label} class="mg-background">
          <div
            ref={panel}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return;
              event.preventDefault();
              event.stopPropagation();
              shut();
            }}
          >
            <h3 class="mg-background-title">{label}</h3>
            {items.length > 0 ? (
              <ul class="mg-background-items" aria-label="What runs">
                {items.map((one) => {
                  const takes = one.takes ?? (one.share === undefined ? null : shareSaid(one.share));
                  return (
                    <li key={one.id}>
                      <span class="mg-background-name">{one.name}</span>
                      {(takes || one.said) && <span class="mg-background-more">{[one.said, takes].filter(Boolean).join(' · ')}</span>}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p class="mg-background-none">{choice === 'paused' ? (pausedSaid ?? 'Nothing runs while it is paused.') : 'Nothing is running now.'}</p>
            )}
            <div class="mg-background-choices" role="radiogroup" aria-label={label}>
              {BACKGROUND_CHOICES.map((one) => {
                const said = words?.[one] ?? CHOICES_SAID[one];
                return (
                  <div key={one} class="mg-background-choice">
                    <label>
                      <input type="radio" name={`${id}-choice`} checked={choice === one} aria-describedby={`${id}-${one}`} data-choice={one} onChange={() => onChoose(one)} />
                      <span class="mg-background-name">{said.name}</span>
                      <span class="mg-background-more" id={`${id}-${one}`}>
                        {said.said}
                      </span>
                    </label>
                    {one === 'paused' && choice === 'paused' && pauses && onPause && (
                      <div class="mg-background-pauses" role="radiogroup" aria-label="For how long">
                        {pauses.map((length) => (
                          <label key={length.id}>
                            <input type="radio" name={`${id}-pause`} checked={length.id === pause} data-pause={length.id} onChange={() => onPause(length.id)} />
                            {length.name}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {details && (
              <button type="button" class="mg-button link mg-background-details" onClick={() => (setOpen(false), details.onPress())}>
                {details.label}
              </button>
            )}
          </div>
        </Popover>
      </OnBody>
    </>
  );
}
