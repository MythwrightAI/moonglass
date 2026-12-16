// __Title__: what it is for, in a sentence a person would say. Change this one: it is a small whole example, a list of
// open things narrowed to one place, one opened beside it, and an act the app may refuse.
//
// It is plain: it is given what it shows and says what was asked of it. It fetches nothing, keeps none of the app's data,
// and draws nothing until it has it. What it decides is in `logic.ts`, with its tests; its states are in `states.tsx`.
//
//   <__Name__ things={open} onDone={(thing) => api.finish(thing.id)} />

import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ask } from '__KIT__/src/core/cells.ts';
import type { Answer } from '__KIT__/src/core/windowed.ts';
import { Badge, Segmented, ViewDrawer } from '__KIT__/src/preact/index.ts';
import type { Thing } from './logic.ts';
import { placesOf, saidOf, worstFirst } from './logic.ts';

// 1. What it is given and what it tells the app: write this first. Every option has a line saying what it is.
export interface __Name__Props {
  /** What is open, in any order; null while it is not known yet. */
  things: readonly Thing[] | null;
  /** Asked to finish one: yes (nothing), and the app then gives `things` without it, or a sentence saying why not. */
  onDone: (thing: Thing) => Answer | Promise<Answer>;
}

// 2. One line over it, in the words a person would ask for it by: the list of parts is written from it.
/**
 * Open things narrowed to one place, each opened beside the list and finished.
 * @panel
 * @also to do, handover, tasks, issues
 */
export function __Name__({ things, onDone }: __Name__Props) {
  const [place, setPlace] = useState('all');
  const [at, setAt] = useState<string | null>(null);
  // Whose it is goes with it: an answer may come once another is open.
  const [refused, setRefused] = useState<{ id: string; why: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const root = useRef<HTMLElement>(null);
  const shown = useMemo(() => worstFirst(things ?? []).filter((one) => place === 'all' || one.place === place), [things, place]);
  const open = shown.find((one) => one.id === at) ?? null;

  const finish = async (thing: Thing) => {
    if (busy) return;
    const next = shown[shown.indexOf(thing) + 1] ?? shown[shown.indexOf(thing) - 1];
    setBusy(thing.id);
    setRefused(null);
    const answer = await ask(() => onDone(thing));
    setBusy(null);
    if (!answer.ok) return setRefused({ id: thing.id, why: answer.why ?? 'It was not done.' });
    // What was pressed goes, so the keyboard is given to the next line; a person who has gone elsewhere is left there.
    const list = root.current;
    if (list?.querySelector('.__name__-notes')?.contains(document.activeElement)) (list.querySelector<HTMLElement>(`[data-id="${next?.id}"]`) ?? list).focus();
    setAt((was) => (was === thing.id ? null : was));
  };

  // What is opened stays in sight as the list makes room for it.
  useLayoutEffect(() => root.current?.querySelector(`[data-id="${at}"]`)?.scrollIntoView({ block: 'nearest' }), [at]);

  // 3. Its states, each said in words: not known yet, nothing there, and the list.
  if (!things) return <p class="__name__-none">Reading what is open…</p>;
  return (
    <section ref={root} class="__name__" aria-label="__Title__" tabIndex={-1} data-beside={open ? '' : undefined}>
      <header class="__name__-head">
        <Segmented label="Where" value={place} options={['all', ...placesOf(things)]} names={{ all: 'Everywhere' }} onChange={setPlace} />
      </header>
      {shown.length === 0 && <p class="__name__-none">Nothing is open{place === 'all' ? '' : ` at ${place}`}.</p>}
      <ul class="__name__-list">
        {shown.map((one) => (
          <li key={one.id}>
            {/* A button, so the keyboard has it for nothing: Tab to it, Enter opens it. */}
            <button type="button" class="__name__-row" data-id={one.id} aria-expanded={one.id === at} onClick={() => setAt(one.id)}>
              <span class="__name__-name">{one.name}</span>
              <span class="__name__-place">{one.place}</span>
              <Badge tone={one.bad ? 'error' : 'neutral'}>{one.bad ? 'Stops work' : 'Can wait'}</Badge>
              <span class="__name__-since">{saidOf(one)}</span>
            </button>
          </li>
        ))}
      </ul>
      {/* It slides in beside the list, gives the keyboard back as it shuts, and is a sheet where the panel is narrow. */}
      <ViewDrawer
        at={open?.id ?? null}
        onClose={() => setAt(null)}
        label="what is open"
        class="__name__-notes"
        size={280}
        head={<h3>{open?.name}</h3>}
        foot={
          <>
            {refused?.id === open?.id && <p class="__name__-refused" role="alert">{refused?.why}</p>}
            {/* Never `disabled` while it waits: that would take the keyboard from under the person. */}
            <button type="button" class="mg-control mg-button primary" aria-disabled={busy !== null} onClick={() => open && void finish(open)}>
              {busy !== null && busy === open?.id ? 'Finishing…' : 'Done'}
            </button>
          </>
        }
      >
        <p>{open?.notes}</p>
      </ViewDrawer>
    </section>
  );
}
