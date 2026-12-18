// The demo's Inbox (decision 0055, Alt+Q): lines addressed to the person, kept by a stand-in source, as Mythwright's
// inbox keeps its own. A line is read once it has been in sight a moment; Save, Put away and Done fade in over its end,
// and r, s, e and d do the same by keys. "A line arrives" adds one at the head; while the list is pointed at it holds
// still, and what came is counted at its head. "Answer the inbox as a server would" makes each change answered a moment
// later (decision 0065), and the server then refuses to put away the line about VF-01042 until its order ships.

import type { MoonGlass } from '../src/core/app.ts';
import type { InboxChange, InboxLine, InboxSource } from '../src/core/inbox.ts';
import { InboxLines } from '../src/preact/index.ts';

const FIRST: InboxLine[] = [
  { id: 'l1', title: 'The paint shop is behind by two cars', said: 'Station 4 waits on base coat; the line slows at Body.', from: 'Line', when: '09:12' },
  { id: 'l2', title: 'Order VF-01042 was moved to Friday', said: 'Northgate Metals sent the roof panels a day late.', from: 'Orders', when: '09:05' },
  { id: 'l3', title: 'You were mentioned in the Spec', said: '“Can the coupe take the wider rim?”', from: 'Ana', when: '08:51', saved: true },
  { id: 'l4', title: 'The night shift built 41 cars', from: 'Line', when: '06:00', read: true },
  { id: 'l5', title: 'Kestrel Drives raised the price of the drivetrain', said: 'From the first of next month, 3% on every unit.', from: 'Suppliers', when: 'Yesterday', read: true },
];

const ARRIVING = ['A new order from Harbour Motors', 'The body line paused for a check', 'Ana answered in the Spec', 'Roundhouse Wheels shipped early'];

/** The stand-in inbox: its lines, each change answered; a line put away or done leaves the list and may come back. */
export function standInInbox(): InboxSource & { arrive(): void; slow: boolean; answerMs: number } {
  let lines = FIRST.map((one) => ({ ...one }));
  const off = new Map<string, InboxLine>();
  const heard = new Set<() => void>();
  let arrived = 0;
  const tell = () => heard.forEach((one) => one());
  const box = {
    /** Answered a moment later, as a server answers, and refusing what a server would. */
    slow: false,
    answerMs: 400,
    lines: () => lines,
    stands: () => 'here' as const,
    change(ids: readonly string[], change: InboxChange): true | string | Promise<true | string> {
      if (box.slow) {
        return new Promise((done) =>
          setTimeout(() => {
            if (change === 'away' && ids.includes('l2')) return done('The factory keeps this line until order VF-01042 ships: it cannot be put away yet.');
            done(answer(ids, change));
          }, box.answerMs),
        );
      }
      return answer(ids, change);
    },
    listen(one: () => void) {
      heard.add(one);
      return () => void heard.delete(one);
    },
    arrive() {
      const title = ARRIVING[arrived % ARRIVING.length]!;
      arrived += 1;
      lines = [{ id: `n${arrived}`, title, from: 'Factory', when: 'Now' }, ...lines];
      tell();
    },
  };
  return box;

  function answer(ids: readonly string[], change: InboxChange): true | string {
    if (change === 'back') {
      lines = [...ids.map((id) => off.get(id)).filter((one): one is InboxLine => Boolean(one)), ...lines];
      for (const id of ids) off.delete(id);
    } else if (change === 'away' || change === 'done') {
      if (ids.some((id) => lines.find((one) => one.id === id)?.saved) && change === 'done') return 'A saved line is not done until it is no longer saved: take its bookmark off first.';
      for (const one of lines.filter((line) => ids.includes(line.id))) off.set(one.id, one);
      lines = lines.filter((one) => !ids.includes(one.id));
    } else {
      lines = lines.map((one) => (ids.includes(one.id) ? { ...one, read: change === 'read' ? true : change === 'unread' ? false : one.read, saved: change === 'save' ? true : change === 'unsave' ? false : one.saved } : one));
    }
    tell();
    return true;
  }
}

/** The demo's inbox, for the rail's count. */
export const inboxBox = standInInbox();

export function addInbox(app: MoonGlass): void {
  const box = inboxBox;
  (window as unknown as { moonglassInbox: unknown }).moonglassInbox = box;
  app.commands.add({ id: 'inbox.arrive', name: 'A line arrives in the inbox', paletteOnly: true, run: () => box.arrive() });
  app.commands.add({ id: 'inbox.slow', name: 'Answer the inbox as a server would, or at once', paletteOnly: true, run: () => void (box.slow = !box.slow) });
  app.views.add({ id: 'inbox', title: 'Inbox', glyph: 'note', home: 'main', body: { kind: 'custom', component: () => <InboxLines source={box} label="Inbox" app={app} onOpen={(line) => app.toasts.add(`${line.title}: opened`)} /> } });
}
