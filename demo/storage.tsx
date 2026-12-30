// The demo's Storage (from the palette, moonglass-138): a storage section that counts, opens what takes the room and frees
// some of it as an app's would, and beside it every state of the section and its parts, held still to be looked at; the
// same bar for memory and for a plan's limit.

import type { VNode } from 'preact';
import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { Counted, FreeOffer, Freeing, Kept } from '../src/core/amounts.ts';
import { AmountBar, Breakdown, FreeUp, StorageSection } from '../src/preact/index.ts';

const [MB, GB] = [1024 ** 2, 1024 ** 3];

const PARTS = [
  { id: 'projects', name: 'Projects', amount: 14.2 * GB },
  { id: 'builds', name: 'Builds', amount: 38.5 * GB },
  { id: 'models', name: 'Pictures and models', amount: 9.1 * GB },
  { id: 'logs', name: 'Logs', amount: 1.3 * GB },
  { id: 'other', name: 'Everything else here', amount: 210 * GB, others: true },
];

const KEPT: Kept[] = [
  { id: 'paint', name: 'Paint shop', sort: 'yours', parts: [{ id: 'paint-files', name: 'Its files', amount: 6.1 * GB }, { id: 'paint-history', name: 'History', amount: 2.4 * GB, parts: [{ id: 'paint-2026', name: '2026', amount: 1.9 * GB }, { id: 'paint-2025', name: '2025', amount: 0.5 * GB }] }, { id: 'paint-said', name: 'What was said', amount: 40 * MB }] },
  { id: 'body', name: 'Body line', sort: 'yours', amount: 5.6 * GB },
  { id: 'kept-builds', name: 'Builds', sort: 'again', amount: 38.5 * GB, said: 'about 12 min to make again' },
  { id: 'thumbs', name: 'Small pictures', sort: 'again', amount: 310 * MB },
  { id: 'logs', name: 'Logs', sort: 'while', amount: 1.3 * GB, said: 'gone after 14 days' },
];

const OFFERS: FreeOffer[] = [
  { id: 'builds', name: 'Builds', amount: 38.5 * GB, ticked: true, said: 'Made again the next time each is run: about 12 minutes for all of them.' },
  { id: 'thumbs', name: 'Small pictures', amount: 310 * MB, ticked: true, said: 'Made again as you look at each.' },
  { id: 'logs', name: 'Logs older than a day', amount: 1.1 * GB, said: 'Gone for good: what ran before today can no longer be read.' },
];

const COUNTED: Counted = { state: 'counted', at: Date.now() - 5 * 60_000 };

/** What every second count finds otherwise, so that the parts are drawn in another order (moonglass-431). */
const AGAIN: Readonly<Record<string, number>> = { builds: 12.4 * GB, 'kept-builds': 12.4 * GB, models: 21.6 * GB };

function Working() {
  const [counted, setCounted] = useState<Counted>({ state: 'never' });
  const [counts, setCounts] = useState(0);
  const [freed, setFreed] = useState<string[]>([]);
  const [freeing, setFreeing] = useState<Freeing | null>(null);
  const here = counted.state !== 'never';
  const found = <T extends { id: string; amount?: number }>(all: readonly T[]): T[] => all.map((one) => (counts > 0 && counts % 2 === 0 && AGAIN[one.id] !== undefined ? { ...one, amount: AGAIN[one.id] } : one));
  const offers = found(OFFERS);
  // What was freed has been made again by the next count.
  const count = () => {
    setCounted({ state: 'counting' });
    setTimeout(() => (setCounted({ state: 'counted', at: Date.now() }), setCounts((n) => n + 1), setFreed([])), 700);
  };
  const free = (ids: string[]) => {
    const amount = offers.filter((one) => ids.includes(one.id)).reduce((sum, one) => sum + one.amount, 0);
    setFreeing({ state: 'going', done: 1, of: 3, said: 'Freeing the builds…' });
    setTimeout(() => setFreeing({ state: 'going', done: 2, of: 3, said: 'Freeing the rest…' }), 400);
    setTimeout(() => (setFreed([...freed, ...ids]), setFreeing({ state: 'done', freed: amount, said: 'The builds are made again as you run each.' })), 900);
  };
  return (
    <StorageSection
      label="This computer’s disk"
      total={512 * GB}
      // An empty part stays in the list, so that the others keep their colours.
      parts={here ? found(PARTS).map((one) => (freed.includes(one.id) ? { ...one, amount: 0 } : one)) : []}
      kept={here ? found(KEPT).filter((one) => !freed.some((id) => one.id === id || one.id === `kept-${id}`)) : []}
      counted={counted}
      onCount={count}
      offers={offers.filter((one) => !freed.includes(one.id))}
      freeing={freeing}
      onFree={free}
      onFreed={() => setFreeing(null)}
    />
  );
}

const nothing = () => undefined;
const STATES: { id: string; said: string; draw: () => VNode }[] = [
  { id: 'counted', said: 'Counted', draw: () => <StorageSection label="Disk" total={512 * GB} parts={PARTS} kept={KEPT} counted={COUNTED} onCount={nothing} offers={OFFERS} onFree={nothing} /> },
  { id: 'open', said: 'What a project is made of', draw: () => <Breakdown label="What takes the room" kept={KEPT} open={['paint', 'paint-history']} sorts={{ yours: 'Your work' }} /> },
  { id: 'near', said: 'Nearly full', draw: () => <AmountBar label="Disk" total={290 * GB} parts={PARTS} nearSaid="Nearly full: 17 GB left." /> },
  { id: 'full', said: 'Full', draw: () => <AmountBar label="Disk" total={273 * GB} parts={PARTS} fullSaid="Full: nothing more can be saved." /> },
  { id: 'never', said: 'Not counted yet', draw: () => <StorageSection label="Disk" total={null} parts={[]} kept={[]} counted={{ state: 'never' }} onCount={nothing} /> },
  { id: 'counting', said: 'Counting the first time', draw: () => <StorageSection label="Disk" total={null} parts={[]} kept={[]} counted={{ state: 'counting' }} onCount={nothing} /> },
  { id: 'again', said: 'Counting again', draw: () => <StorageSection label="Disk" total={512 * GB} parts={PARTS} kept={[]} counted={{ state: 'counting' }} onCount={nothing} offers={OFFERS} onFree={nothing} /> },
  { id: 'empty', said: 'Nothing kept', draw: () => <StorageSection label="Disk" total={512 * GB} parts={[]} kept={[]} counted={COUNTED} onCount={nothing} /> },
  { id: 'failed', said: 'Could not be read', draw: () => <StorageSection label="Disk" total={null} parts={[]} kept={[]} counted={{ state: 'failed', why: 'the folder cannot be read by this program.' }} onCount={nothing} /> },
  { id: 'free', said: 'Free up space', draw: () => <FreeUp offers={OFFERS} onFree={nothing} onClose={nothing} /> },
  { id: 'going', said: 'Freeing', draw: () => <FreeUp offers={OFFERS} onFree={nothing} freeing={{ state: 'going', done: 12, of: 30, said: 'Freeing the builds, 12 of 30…' }} /> },
  { id: 'unknown', said: 'Freeing, how far not known', draw: () => <FreeUp offers={OFFERS} onFree={nothing} freeing={{ state: 'going' }} /> },
  { id: 'done', said: 'Freed', draw: () => <FreeUp offers={OFFERS} onFree={nothing} onClose={nothing} freeing={{ state: 'done', freed: 38.8 * GB, said: 'The builds are made again as you run each.' }} /> },
  { id: 'refused', said: 'Refused', draw: () => <FreeUp offers={OFFERS} onFree={nothing} onClose={nothing} freeing={{ state: 'refused', why: 'A build is running, and its files are in use. Stop it, or try again once it ends.', freed: 310 * MB }} /> },
  { id: 'none', said: 'Nothing to free', draw: () => <FreeUp offers={[]} onFree={nothing} onClose={nothing} /> },
  { id: 'memory', said: 'Memory, by the same bar', draw: () => <AmountBar label="Memory" total={32 * GB} parts={[{ id: 'a', name: 'This window', amount: 1.8 * GB }, { id: 'b', name: 'Agents', amount: 6.2 * GB }, { id: 'c', name: 'Other programs', amount: 9.4 * GB, others: true }]} /> },
  { id: 'plan', said: 'A plan’s limit, in its own units', draw: () => <AmountBar label="This month’s runs" total={2000} parts={[{ id: 'a', name: 'Checks', amount: 1240 }, { id: 'b', name: 'Builds', amount: 610 }]} said={(amount) => `${amount.toLocaleString('en')} ${amount === 1 ? 'run' : 'runs'}`} nearSaid="Nearly all used, until the 1st." /> },
];

export function addStorage(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.storage', name: 'Open view: Storage', paletteOnly: true, run: () => app.openView('storage') });
  app.views.add({
    id: 'storage',
    title: 'Storage',
    glyph: 'gear',
    home: 'main',
    body: {
      kind: 'custom',
      component: () => (
        <div class="demo-storage">
          <section data-part="working" aria-label="Storage">
            <h3>Storage</h3>
            <Working />
          </section>
          <div class="demo-storage-states">
            {STATES.map((one) => (
              <section key={one.id} data-state-of={one.id} aria-label={one.said}>
                <h4>{one.said}</h4>
                {one.draw()}
              </section>
            ))}
          </div>
        </div>
      ),
    },
  });
}
