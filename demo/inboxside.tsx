// The demo's Side inbox (from the palette): the inbox and Saved as Mythwright's side panel draws them (gaps 154 and
// 174), in two columns a side panel wide: the panel's name over the lines, what waits said with Mark all as read, each
// line its sender and when over its words on two lines at most, the workspace at the panel's foot (gap 179); Saved under
// its way back, each line where it was said.

import { useEffect, useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import type { InboxChange, InboxLine, InboxSource } from '../src/core/inbox.ts';
import { Glyph, InboxLines, ViewTabs, WorkspaceSwitcher } from '../src/preact/index.ts';
import { useHeard } from '../src/preact/workbench.tsx';

// As the panel has them: who said it over the words.
const INBOX: InboxLine[] = [
  { id: 'i1', title: 'Line', said: 'The paint shop is behind by two cars: station 4 waits on base coat, and the line slows at Body until it comes.', when: '9m' },
  { id: 'i2', title: 'Ana', said: 'You were mentioned in the Spec: “Can the coupe take the wider rim?”', when: '24m' },
  { id: 'i3', title: 'Orders', said: 'VF-01042 moved to Friday.', when: '1h', read: true },
  { id: 'i4', title: 'Suppliers', said: 'Kestrel Drives raised the price of the drivetrain by 3% on every unit from the first of next month.', when: '1d', read: true },
];

const SAVED: InboxLine[] = [
  { id: 's1', title: 'Ana', said: 'Can the coupe take the wider rim, or does the arch need another 4 mm?', where: '#spec', when: '08:51', read: true, saved: true },
  { id: 's2', title: 'Line', said: 'The night shift built 41 cars.', where: '#body-line', when: 'Mon', read: true, saved: true },
];

function savedSource(): InboxSource {
  let lines = SAVED.map((one) => ({ ...one }));
  const heard = new Set<() => void>();
  return {
    lines: () => lines,
    stands: () => 'here',
    change(ids: readonly string[], change: InboxChange) {
      if (change === 'unsave' || change === 'away' || change === 'done') lines = lines.filter((one) => !ids.includes(one.id));
      heard.forEach((one) => one());
      return true;
    },
    listen(one: () => void) {
      heard.add(one);
      return () => void heard.delete(one);
    },
  };
}

function SideInbox({ app }: { app: MoonGlass }) {
  const [saved] = useState(savedSource);
  const [source] = useState<InboxSource>(() => {
    let lines = INBOX.map((one) => ({ ...one }));
    const heard = new Set<() => void>();
    return {
      lines: () => lines,
      stands: () => 'here',
      change(ids, change) {
        lines = lines.map((one) => (ids.includes(one.id) ? { ...one, read: change === 'read' ? true : change === 'unread' ? false : one.read, saved: change === 'save' ? true : change === 'unsave' ? false : one.saved } : one)).filter((one) => !(ids.includes(one.id) && (change === 'away' || change === 'done')));
        heard.forEach((one) => one());
        return true;
      },
      listen(one) {
        heard.add(one);
        return () => void heard.delete(one);
      },
    };
  });
  useHeard((heard) => source.listen(heard));
  // The panel's foot: the workspace it is of, its menu 256 px wide as Mythwright's (gap 179).
  const [space, setSpace] = useState('Mythwright');
  useEffect(() => app.menus.add({ id: 'demo.foot-workspaces', title: 'Workspaces', width: 256, items: () => ['Mythwright', 'Shop', 'Research'].map((one) => ({ id: one, label: one, checked: one === space, run: () => setSpace(one) })) }), [space]);
  const unread = source.lines().filter((one) => !one.read);
  return (
    <div class="demo-sideinbox">
      <div class="demo-sideinbox-panel" data-demo-inbox>
        <div class="demo-sideinbox-lines">
          <InboxLines
            look="side"
            source={source}
            label="Inbox"
            app={app}
            dwell={0}
            title="Inbox"
            said={unread.length ? `${unread.length} unread` : 'All read'}
            all={{ label: 'Mark all as read', disabled: unread.length === 0, onPress: () => void source.change(unread.map((one) => one.id), 'read') }}
            onOpen={(line) => app.toasts.add(`${line.title}: opened`)}
          />
        </div>
        <div class="demo-sideinbox-foot">
          <WorkspaceSwitcher look="foot" id={space.toLowerCase()} name={space} menu="demo.foot-workspaces" letters={1} />
        </div>
      </div>
      <SoughtInbox app={app} source={source} />
      <div class="demo-sideinbox-panel" data-demo-saved>
        <InboxLines look="side" source={saved} label="Saved" app={app} dwell={0} title="Saved" back={{ label: 'Back to the inbox', onPress: () => app.toasts.add('Back to the inbox') }} onOpen={(line) => app.toasts.add(`${line.title}: opened`)} />
      </div>
    </div>
  );
}

/** The inbox with its search and Saved between its name and its lines, as Mythwright's side panel (gap 199). */
function SoughtInbox({ app, source }: { app: MoonGlass; source: InboxSource }) {
  const [at, setAt] = useState('all');
  const [words, setWords] = useState('');
  const sought = useMemo<InboxSource>(() => {
    const wanted = words.trim().toLowerCase();
    return { ...source, lines: () => source.lines().filter((one) => (at === 'all' || !one.read) && (!wanted || `${one.title} ${one.said}`.toLowerCase().includes(wanted))) };
  }, [source, words, at]);
  return (
    <div class="demo-sideinbox-panel" data-demo-sought>
      <InboxLines
        look="side"
        source={sought}
        label="Inbox, searched"
        app={app}
        dwell={0}
        title="Inbox"
        shows={at}
        tabs={<ViewTabs label="Inbox" tabs={[{ id: 'all', name: 'All' }, { id: 'unread', name: 'Unread' }]} at={at} onPick={setAt} />}
        seek={{ value: words, onInput: setWords, placeholder: 'Search the inbox', keys: 'Alt /' }}
        entry={{ label: 'Saved', count: SAVED.length, mark: <Glyph name="bookmark" path="M6 3h12v18l-6-4-6 4z" />, tip: 'What you saved to come back to', onPress: () => app.toasts.add('Saved opened') }}
        onOpen={(line) => app.toasts.add(`${line.title}: opened`)}
      />
    </div>
  );
}

export function addSideInbox(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.side-inbox', name: 'Open view: Side inbox', paletteOnly: true, run: () => app.openView('side-inbox') });
  app.views.add({ id: 'side-inbox', title: 'Side inbox', glyph: 'note', home: 'main', body: { kind: 'custom', component: () => <SideInbox app={app} /> } });
}
