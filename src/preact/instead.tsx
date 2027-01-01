// What is to stand where a named colour was, asked before one that is used is taken away (moonglass-450, decision 0236): a
// plain dialog of the kit, the bare colour chosen as it opens, since with it nothing looks any different, and the other
// named ones under it by colour and name. One stop of Tab, the arrows, Home, End and a name's first letters along them.

import { useRef, useState } from 'preact/hooks';
import { menuStep, typeahead } from '../core/menu.ts';
import type { NamedColour } from '../core/namedcolours.ts';
import { knownUses } from '../core/namedcolours.ts';
import { asked } from './asked.tsx';
import { swatchGround } from './colourpicker.tsx';
import { Dialog } from './dialog.tsx';

/** What stands where a colour was: another named one, by its id, or the bare colour. */
export type Instead = { id: string } | { value: string };

function Ask({ open, answer, colour, others }: { open: boolean; answer: (instead: Instead | null) => void; colour: NamedColour; others: readonly NamedColour[] }) {
  const [at, setAt] = useState(0);
  const lines = useRef<HTMLDivElement>(null);
  const typed = useRef({ word: '', at: 0 });
  const uses = knownUses(colour);
  const bare = `Keep the bare colour there, ${colour.value}`;
  const names = [bare, ...others.map((one) => one.name)];
  const items = names.map((label, i) => ({ id: String(i), label }));
  const go = (to: number) => {
    setAt(to);
    (lines.current?.children[to] as HTMLElement | undefined)?.focus();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    let to = menuStep(items, at, event.key);
    if (to === null && event.key.length === 1 && event.key !== ' ') {
      const time = performance.now();
      typed.current = { word: time - typed.current.at < 700 ? typed.current.word + event.key : event.key, at: time };
      to = typeahead(names, items, at, typed.current.word);
    }
    if (to === null) return;
    event.preventDefault();
    go(to);
  };
  const used = uses === null ? 'It is not known how often it is used.' : `It is used ${uses === 1 ? 'once' : `${uses} times`}.`;
  return (
    <Dialog
      open={open}
      look="plain"
      label={`Remove “${colour.name}”?`}
      class="mg-instead"
      onClose={() => answer(null)}
      footer={
        <>
          <button type="button" class="mg-control mg-button" onClick={() => answer(null)}>
            Cancel
          </button>
          <button type="button" class="mg-control mg-button danger" data-autofocus={others.length ? undefined : true} onClick={() => answer(at === 0 ? { value: colour.value } : { id: others[at - 1]!.id })}>
            Remove
          </button>
        </>
      }
    >
      <p class="mg-asked-says">{others.length ? `${used} What is to stand there?` : `${used} What uses it keeps the bare colour, ${colour.value}.`}</p>
      {others.length > 0 && (
        <div ref={lines} class="mg-instead-lines" role="radiogroup" aria-label="What is to stand there" onKeyDown={onKeyDown}>
          {names.map((name, i) => (
            <button
              key={i}
              type="button"
              role="radio"
              class="mg-options-colour"
              data-instead={i ? others[i - 1]!.id : ''}
              aria-checked={i === at}
              tabIndex={i === at ? 0 : -1}
              data-autofocus={i === 0 || undefined}
              onClick={() => go(i)}
            >
              <span class="mg-swatch-chip" style={swatchGround(i ? others[i - 1]!.value : colour.value)} aria-hidden="true" />
              <span class="mg-instead-name">{name}</span>
            </button>
          ))}
        </div>
      )}
    </Dialog>
  );
}

/** Asks what is to stand where `colour` was; null where it was called off. */
export function askInstead(colour: NamedColour, others: readonly NamedColour[]): Promise<Instead | null> {
  return asked<Instead | null>(null, (open, answer) => <Ask open={open} answer={answer} colour={colour} others={others} />);
}
