// The demo's Boards (from the palette): FrameCanvas (decision 0068, moonglass-12), a shop's pages as frames on an endless
// board, each its own HTML: a sign-up form whose fields and button keep their presses, a product card, a locked brand
// sheet, and two hundred small frames far to the right to be panned to. The app keeps the frames and answers each change:
// a frame put left of the board's edge (x under 0) is refused in a sentence, a moment later, and goes back.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { BoardFrame, FrameChange } from '../src/preact/index.ts';
import { FrameCanvas } from '../src/preact/index.ts';

// Laid inside 640 by 410 of the board's pixels, so that at 100% all four stand whole in the room the demo leaves the board
// in a window 1440 by 900 (800 by 476 under the rulers, the view beginning 40 before the board's corner), a frame widened
// or moved by a few pixels included. The pages were 600 tall, and the brand sheet stood under the room, out of sight.
const PAGES: BoardFrame[] = [
  { id: 'signup', name: 'Sign up', box: { x: 0, y: 0, width: 320, height: 260 } },
  { id: 'product', name: 'Product', box: { x: 360, y: 0, width: 280, height: 260 } },
  { id: 'empty', name: 'Empty', box: { x: 360, y: 300, width: 180, height: 110 } },
  { id: 'brand', name: 'Brand sheet', box: { x: 0, y: 300, width: 260, height: 110 }, locked: true },
];

const FAR: BoardFrame[] = Array.from({ length: 200 }, (_, i) => ({ id: `far-${i + 1}`, name: `Frame ${i + 1}`, box: { x: 3000 + (i % 20) * 140, y: (Math.floor(i / 20)) * 120, width: 120, height: 90 } }));

function Face({ frame }: { frame: BoardFrame }) {
  if (frame.id === 'signup')
    return (
      <form class="demo-boards-page" onSubmit={(event) => event.preventDefault()}>
        <h2>Make an account</h2>
        <label>
          Email
          <input type="email" name="email" placeholder="you@example.com" />
        </label>
        <label>
          Password
          <input type="password" name="password" />
        </label>
        <button type="submit" class="mg-control mg-button primary">
          Sign up
        </button>
      </form>
    );
  if (frame.id === 'product')
    return (
      <div class="demo-boards-page">
        <div class="demo-boards-picture" />
        <h2>Linen shirt</h2>
        <p>Washed linen, a loose cut. 64 €</p>
      </div>
    );
  if (frame.id === 'brand')
    return (
      <div class="demo-boards-page demo-boards-brand">
        <h2>Brand</h2>
        <p>Locked: it may not be moved.</p>
      </div>
    );
  return <div class="demo-boards-page demo-boards-small">{frame.name}</div>;
}

function Boards({ app }: { app: MoonGlass }) {
  const [frames, setFrames] = useState<BoardFrame[]>(() => [...PAGES, ...FAR]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [scale, setScale] = useState(1);
  const [whole, setWhole] = useState<(() => void) | null>(null);
  const change = (changes: FrameChange[]) =>
    new Promise<string | null>((answer) =>
      setTimeout(() => {
        const left = changes.find((one) => one.box.x < 0);
        if (left) return answer(`${frames.find((one) => one.id === left.id)?.name ?? 'A frame'} cannot stand left of the board's edge: put it at 0 or further right.`);
        setFrames((was) => was.map((one) => ({ ...one, box: changes.find((each) => each.id === one.id)?.box ?? one.box })));
        answer(null);
      }, 120),
    );
  return (
    <div class="demo-boards">
      <div class="demo-boards-bar">
        <strong>Shop</strong>
        <span class="demo-boards-zoom">{Math.round(scale * 100)}%</span>
        <span class="demo-boards-chosen">{chosen.length ? `${chosen.length} chosen` : 'Nothing chosen'}</span>
        <button type="button" class="mg-control mg-button" onClick={() => whole?.()}>
          Show all
        </button>
      </div>
      <div class="demo-boards-room">
        <FrameCanvas
          app={app}
          label="Shop board"
          frames={frames}
          face={(frame) => <Face frame={frame} />}
          chosen={chosen}
          onChoose={setChosen}
          onChange={change}
          onView={(view) => {
            setScale(view.scale);
            setWhole(() => view.whole);
          }}
        />
      </div>
    </div>
  );
}

/** Registers the Boards, opened from the palette. */
export function addBoards(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.boards', name: 'Open view: Boards', paletteOnly: true, run: () => app.openView('boards') });
  app.views.add({ id: 'boards', title: 'Boards', glyph: 'grid', home: 'main', body: { kind: 'custom', component: () => <Boards app={app} /> } });
}
