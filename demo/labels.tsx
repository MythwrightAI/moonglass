// Printing (moonglass-165): the stores' bin labels laid on sheets of A4, several to a page, seen as they print and printed; and
// the stock as it is seen, printed on the paper chosen.

import { useRef, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { LabelSheet, printElement, Segmented } from '../src/preact/index.ts';

const BINS = Array.from({ length: 30 }, (_, n) => ({ bin: `B-${String(101 + n)}`, part: ['Door seal', 'Wheel nut', 'Wiper arm', 'Mirror glass', 'Brake pad', 'Fuse, 15 A'][n % 6]!, count: 20 + ((n * 37) % 180) }));
const STOCK = BINS.slice(0, 6);
const PAPERS = ['a4', 'letter'] as const;

function Labels() {
  const stock = useRef<HTMLDivElement>(null);
  const [paper, setPaper] = useState<(typeof PAPERS)[number]>('a4');
  return (
    <div class="demo-changes demo-labels">
      <h2 class="demo-run-head">The stock, as it is seen</h2>
      <div class="demo-labels-print">
        <Segmented label="Paper" options={PAPERS} value={paper} onChange={setPaper} names={{ a4: 'A4', letter: 'Letter' }} />
        <button type="button" class="mg-button" onClick={() => stock.current && void printElement(stock.current, { paper, orientation: 'landscape' })}>
          Print the stock
        </button>
      </div>
      <div ref={stock} class="demo-labels-stock">
        <table>
          <thead>
            <tr>
              <th>Bin</th>
              <th>Part</th>
              <th>In stock</th>
            </tr>
          </thead>
          <tbody>
            {STOCK.map((one) => (
              <tr key={one.bin}>
                <td>{one.bin}</td>
                <td>{one.part}</td>
                <td>{one.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 class="demo-run-head">Bin labels</h2>
      <LabelSheet
        title="The bins' labels"
        items={BINS}
        label={{ width: 63.5, height: 38.1 }}
        gap={{ x: 2.5, y: 0 }}
        margin={7}
        name={(one) => `${one.bin}, ${one.part}`}
        draw={(one) => (
          <div class="demo-labels-label">
            <b>{one.bin}</b>
            <span>{one.part}</span>
          </div>
        )}
      />
    </div>
  );
}

export function addLabels(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.labels', name: 'Open view: Labels', paletteOnly: true, run: () => app.openView('labels') });
  app.views.add({ id: 'labels', title: 'Labels', glyph: 'table', home: 'main', body: { kind: 'custom', component: Labels } });
}
