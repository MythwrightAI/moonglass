// The allotments' own board (`?own`): the shed, drawn the app's own way. It is long enough to scroll, has a note the page
// keeps in it, cards that each open a tool, and a way to lock the shed at its foot. `moonglassDemo.shed` draws a card anew,
// takes one away, and says of which kind the shed is, for a check.

import { useEffect, useRef } from 'preact/hooks';
import type { MessagingThing } from '../../src/core/messagingsource.ts';
import type { MessagingDrawn, MessagingHands } from '../../src/templates/messaging/code.ts';

const NAMES = ['Spade', 'Fork', 'Rake', 'Hoe', 'Shears', 'Trowel', 'Barrow', 'Sieve', 'Dibber', 'Saw'];
const TOOLS = Array.from({ length: 90 }, (_, i) => ({ id: `tool-${i + 1}`, name: `${NAMES[i % NAMES.length]} ${i + 1}` }));

export function shedOf(tell: () => void) {
  let tools = TOOLS;
  let kind = 'app:shed';
  let locked: string | null = null;

  const thing = (id: string): MessagingThing | null => {
    if (id === 'shed')
      return { kind: kind as `app:${string}`, id, title: 'The shed', says: kind === 'app:ledger' ? 'Ninety tools, and who has them' : undefined, acts: [{ id: 'lock', label: 'Lock the shed' }], answered: locked, by: locked && 'sol' };
    const tool = tools.find((one) => one.id === id);
    return tool ? { kind: 'app:tool', id, title: tool.name } : null;
  };

  function Shed({ hands, mark }: { hands: MessagingHands; mark: string | null }) {
    const list = useRef<HTMLUListElement>(null);
    useEffect(() => {
      if (mark) list.current?.querySelector(`[data-thing="${mark}"]`)?.scrollIntoView({ block: 'center' });
    }, [mark]);
    const open = (id: string) => hands.open({ kind: 'thing', id });
    return (
      <div class="shed">
        <label class="shed-note">
          Note on the shed <input type="text" spellcheck={false} />
        </label>
        <ul ref={list}>
          {tools.map((one, i) => (
            <li key={one.id}>
              {/* The first is its own press; the others have theirs inside them. */}
              {i === 0 ? (
                <button type="button" class="shed-card" data-thing={one.id} data-marked={mark === one.id ? '' : undefined} onClick={() => open(one.id)}>
                  {one.name}
                </button>
              ) : (
                <div class="shed-card" data-thing={one.id} data-marked={mark === one.id ? '' : undefined}>
                  <button type="button" onClick={() => open(one.id)}>
                    {one.name}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  return {
    thing,
    cards: () => tools,
    answer: (act: string): true => ((locked = act), tell(), true),
    things: {
      'app:shed': { glyph: 'board', board: (_, hands, { mark }) => <Shed hands={hands} mark={mark} /> },
      // Of the template's tasks only their words are the app's: their board stays the template's.
      tasks: { glyph: 'board', says: () => 'What is still to be done' },
      'app:tool': { opened: (one) => <p>{one.title} hangs on the third nail.</p> },
    } satisfies Record<string, MessagingDrawn>,
    check: {
      anew: async (id: string) => {
        const all = tools;
        for (const some of [all.filter((one) => one.id !== id), all]) {
          tools = some;
          tell();
          await frames();
        }
      },
      gone: (id: string) => ((tools = tools.filter((one) => one.id !== id)), tell()),
      kind: (next: string) => ((kind = next), tell()),
    },
  };
}
