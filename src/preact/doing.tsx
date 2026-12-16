// What an agent is doing (moonglass-143): one short line beside its name, "Choosing the stack, 2 of 4", with the mark of a
// step being done, which a press or a key opens to the whole list; and the list, alone where an app has the room. Each
// line is told by its mark's shape and its word, never by colour alone. The lines are the app's, as they are
// (`src/core/doing.ts`); with none, nothing is drawn. Nothing here spins: how long the line being done has stood is said
// in minutes, after a time the app gives. What changes slides in, and is read out once, as it settles.
//
//   <Doing name={<strong>Claude</strong>} steps={steps} sinceAfter={60_000} />
//   <DoingList label="What Claude is doing" steps={steps} sinceAfter={60_000} />

import type { ComponentChildren } from 'preact';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { DoingStep } from '../core/doing.ts';
import { doingFor, doingForNext, doingNow, doingSaid, doingStateSaid } from '../core/doing.ts';
import { Clamped } from './fit.tsx';
import { presenceProps, usePresence } from './presence.tsx';
import { StepMark } from './runs.tsx';

const MARK = { waiting: 'waiting', doing: 'running', done: 'done' } as const;
/** How long a change settles before it is read out, so several at once are one. */
const SETTLES_MS = 700;

/** How long the line being done has stood, said again only as the words change. */
function useFor(step: DoingStep | null, after: number | undefined): string | null {
  const [, again] = useState(0);
  useEffect(() => {
    const wait = doingForNext(step, Date.now(), after);
    if (wait === null) return;
    let timer = setTimeout(function next() {
      again((was) => was + 1);
      const wait = doingForNext(step, Date.now(), after);
      if (wait !== null) timer = setTimeout(next, wait + 20);
    }, wait + 20);
    return () => clearTimeout(timer);
  }, [step?.id, step?.state, step?.since, after]);
  return doingFor(step, Date.now(), after);
}

/** Reads `words` out once they have changed and settled; nothing as it is first drawn. */
function Voice({ words }: { words: string }) {
  const [said, setSaid] = useState('');
  const first = useRef(words);
  useEffect(() => {
    if (words === first.current) return;
    first.current = words;
    const timer = setTimeout(() => setSaid(words), SETTLES_MS);
    return () => clearTimeout(timer);
  }, [words]);
  return (
    <span class="mg-doing-voice" role="status">
      {said}
    </span>
  );
}

/** Whether what is drawn for the first time now has come since the part was: it slides in, and what was there at first does not. */
function useCame(): boolean {
  const drawn = useRef(false);
  useEffect(() => void (drawn.current = true), []);
  return drawn.current;
}

/** A piece that slides in as it comes, and stays still where it was there from the first. */
function Coming({ as: Element, came, children, ...rest }: { as: 'li' | 'span'; came: boolean; children: ComponentChildren; class: string; 'data-state'?: string; 'aria-current'?: 'step' }) {
  const [slides] = useState(came);
  return (
    <Element {...rest} data-came={slides || undefined}>
      {children}
    </Element>
  );
}

const sentence = (steps: readonly DoingStep[]) => {
  const now = doingSaid(steps);
  return now ? `${now.text}, ${now.count}` : '';
};

export interface DoingListProps {
  steps: readonly DoingStep[];
  /** What the list is called, for those who cannot see it. */
  label?: string;
  /** Say how long the line being done has stood once it has for this long, in ms; never said without it. */
  sinceAfter?: number;
  /** Not read out: something beside it says the changes (`Doing` does). */
  silent?: boolean;
}

/**
 * A to-do list of steps: which are done, which is being done and how long it has stood, which wait.
 * @also progress, checklist, to do list, tasks, agent
 * @not says how steps stand; they are not ticked off by a person.
 */
export function DoingList({ steps, label = 'What is being done', sinceAfter, silent = false }: DoingListProps) {
  const list = useRef<HTMLOListElement>(null);
  const now = doingNow(steps);
  const stood = useFor(now?.step ?? null, sinceAfter);
  const at = now?.step.id;
  const came = useCame();
  // The list alone moves, never the page it is on.
  useLayoutEffect(() => {
    const held = list.current;
    const line = held?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!held) return;
    // Longer than its room, it is a stop of Tab's, so the arrows scroll it.
    if (held.scrollHeight > held.clientHeight + 1) held.tabIndex = 0;
    else held.removeAttribute('tabindex');
    if (!line) return;
    const [box, one] = [held.getBoundingClientRect(), line.getBoundingClientRect()];
    if (one.top < box.top) held.scrollTop += one.top - box.top;
    else if (one.bottom > box.bottom) held.scrollTop += one.bottom - box.bottom;
  }, [at, steps.length]);
  if (!steps.length) return null;
  return (
    <>
      <ol class="mg-doing-list" ref={list} aria-label={label}>
        {steps.map((step) => (
          <Coming as="li" came={came} key={step.id} class="mg-doing-step" data-state={step.state} aria-current={step.state === 'doing' && step.id === at ? 'step' : undefined}>
            <span class="mg-doing-mark" aria-hidden="true">
              <StepMark state={MARK[step.state]} />
            </span>
            <span class="mg-doing-text">
              <Clamped as="span">{step.text}</Clamped>
            </span>
            <Coming as="span" came={came} class="mg-doing-state" key={step.state}>
              {doingStateSaid(step.state)}
              {step.id === at && stood && <span class="mg-doing-since"> {stood}</span>}
            </Coming>
          </Coming>
        ))}
      </ol>
      {!silent && <Voice words={sentence(steps)} />}
    </>
  );
}

export interface DoingProps extends Omit<DoingListProps, 'silent'> {
  /** Who is doing it, before the line: the app's. */
  name?: ComponentChildren;
  /** Open as it is first drawn. */
  opened?: boolean;
  /** Told it opened or closed. */
  onOpened?: (open: boolean) => void;
}

/**
 * What an agent or a job is doing now, in one line that opens to its list of steps.
 * @also progress, checklist, to do list, task running, agent
 */
export function Doing({ name, steps, label = 'What is being done', sinceAfter, opened = false, onOpened }: DoingProps) {
  const [open, setOpen] = useState(opened);
  const id = useId();
  const now = doingNow(steps);
  const stood = useFor(now?.step ?? null, sinceAfter);
  const shown = usePresence(open && steps.length > 0, { kind: 'slide-down', distance: '6px' });
  const said = doingSaid(steps);
  const came = useCame();
  if (!now || !said) return null;
  const turn = (to: boolean) => {
    setOpen(to);
    onOpened?.(to);
  };
  return (
    <div
      class="mg-doing"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        event.preventDefault();
        event.stopPropagation();
        turn(false);
        event.currentTarget.querySelector<HTMLElement>('.mg-doing-line')?.focus();
      }}
    >
      <button type="button" class="mg-doing-line" aria-expanded={open} aria-controls={`${id}-list`} onClick={() => turn(!open)}>
        {name && <span class="mg-doing-name">{name}</span>}
        <span class="mg-doing-mark" aria-hidden="true">
          <StepMark state={now.all ? 'done' : MARK[now.step.state]} />
        </span>
        <Coming as="span" came={came} class="mg-doing-now" key={`${now.step.id}:${now.step.state}`}>
          <span class="mg-doing-said">{said.text},</span>
          <span class="mg-doing-count">{said.count}</span>
        </Coming>
        {stood && <span class="mg-doing-since">{stood}</span>}
        <svg class="mg-doing-turn" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5l3 3 3-3" />
        </svg>
      </button>
      {shown.rendered && (
        <div {...presenceProps(shown, 'mg-doing-open')} id={`${id}-list`}>
          <DoingList steps={steps} label={label} sinceAfter={sinceAfter} silent />
        </div>
      )}
      <Voice words={sentence(steps)} />
    </div>
  );
}
