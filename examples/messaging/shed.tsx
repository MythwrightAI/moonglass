// The allotments' own board (`?own`): the shed, drawn the app's own way. It is long enough to scroll, has a note the page
// keeps in it, cards that each open a tool, and a way to lock the shed at its foot. As `app:racks` it is the kit's `Board`,
// the tools that hang and those that are out. `moonglassDemo.shed` draws a card anew, takes one away, moves one, and says of
// which kind the shed is, for a check.

import { useEffect, useMemo, useRef } from 'preact/hooks';
import type { ReadOnlyBoardSource } from '../../src/core/board.ts';
import type { MessagingThing } from '../../src/core/messagingsource.ts';
import { Board } from '../../src/preact/index.ts';
import type { MessagingDrawn, MessagingHands } from '../../src/templates/messaging/code.ts';

const NAMES = ['Spade', 'Fork', 'Rake', 'Hoe', 'Shears', 'Trowel', 'Barrow', 'Sieve', 'Dibber', 'Saw'];
const TOOLS = Array.from({ length: 90 }, (_, i) => ({ id: `tool-${i + 1}`, name: `${NAMES[i % NAMES.length]} ${i + 1}` }));

export function shedOf(tell: () => void, listen: (heard: () => void) => () => void) {
  let tools = TOOLS;
  // On the racks, the half that is out of the shed.
  let out = TOOLS.slice(45).map((one) => one.id);
  // On the shed's own board, those lent from it, in a list of their own under the others.
  let lent: readonly string[] = [];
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
    const cardOf = (one: (typeof TOOLS)[number]) => (
      <li key={one.id}>
        {/* The first is its own press; the others have theirs inside them. */}
        {one.id === TOOLS[0]!.id ? (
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
    );
    return (
      <div class="shed">
        <label class="shed-note">
          Note on the shed <input type="text" spellcheck={false} />
        </label>
        <ul ref={list}>{tools.filter((one) => !lent.includes(one.id)).map(cardOf)}</ul>
        {lent.length > 0 && <ul aria-label="Lent out">{tools.filter((one) => lent.includes(one.id)).map(cardOf)}</ul>}
      </div>
    );
  }

  function Racks({ hands, mark }: { hands: MessagingHands; mark: string | null }) {
    const source = useMemo<ReadOnlyBoardSource>(
      () => ({
        stands: () => 'here',
        columns: () => [
          { id: 'hung', name: 'Hung up' },
          { id: 'out', name: 'Out' },
        ],
        cards: (column) =>
          (column === 'out' ? out.flatMap((id) => tools.filter((one) => one.id === id)) : tools.filter((one) => !out.includes(one.id))).map((one) => ({ id: one.id, title: one.name, column })),
        listen,
      }),
      [],
    );
    return (
      <Board
        source={source}
        readOnly
        label="The racks"
        columns="open"
        fit="face"
        reveal={mark}
        onOpen={(card) => hands.open({ kind: 'thing', id: card.id })}
        face={(card) => (
          <span data-thing={card.id} data-card-title="">
            {card.title}
          </span>
        )}
      />
    );
  }

  // A card of the app's own in a conversation, with two ways on from it.
  const way: MessagingThing = { kind: 'app:way', id: 'way', title: 'Where to go' };

  const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  return {
    thing,
    way,
    cards: () => tools,
    answer: (act: string): true => ((locked = act), tell(), true),
    things: {
      'app:shed': { glyph: 'board', board: (_, hands, { mark }) => <Shed hands={hands} mark={mark} /> },
      'app:racks': { glyph: 'board', board: (_, hands, { mark }) => <Racks hands={hands} mark={mark} /> },
      'app:way': {
        card: (_, hands) => (
          <p>
            <button type="button" class="mg-button" onClick={() => hands.follow('#/board/shed')}>
              Go to the shed
            </button>{' '}
            <button type="button" class="mg-button" onClick={() => hands.follow('#/in/plots')}>
              Go to the plots
            </button>
          </p>
        ),
      },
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
      // To the other column: on the racks among the others there, on the shed's own board to the end of the lent ones.
      move: (id: string) => {
        out = out.includes(id) ? out.filter((one) => one !== id) : [...out.slice(0, 30), id, ...out.slice(30)];
        lent = lent.includes(id) ? lent.filter((one) => one !== id) : [...lent, id];
        tell();
      },
      gone: (id: string) => ((tools = tools.filter((one) => one.id !== id)), tell()),
      kind: (next: string) => ((kind = next), tell()),
    },
  };
}
