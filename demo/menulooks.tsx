// The demo's Menus (from the palette): a menu's looks as Mythwright draws them (decision 0135, gaps 150 and 172). A
// lane's menu as its row menu (a heading at 12 px, a mark before each line, the bot's rule in words that wrap, the
// check at the end); who takes part as its list of people (a name in bold over what they are, the app's letters on a
// face, a line that adds somebody); and a table whose column's menu opens on a press on its head, 252 px wide, headed
// by the column's mark and its name, renamed in place, over what it is for. Beside them a page list's pencil and bin,
// the bin not to be pressed while one page is left, saying why, and the bar's moon or sun (gaps 164 and 165).

import { TableViews } from './pageviews.tsx';
import type { MoonGlass } from '../src/core/app.ts';
import type { View } from '../src/core/views.ts';
import type { Field, TableSource } from '../src/core/windowed.ts';
import { useEffect, useState } from 'preact/hooks';
import { IconButton, openMenuOf } from '../src/preact/index.ts';

const PARTS = [
  { name: 'Door panel', station: 'Body', count: 24 },
  { name: 'Wheel hub', station: 'Chassis', count: 96 },
  { name: 'Seat frame', station: 'Trim', count: 41 },
];

const VIEWS: View[] = [{ id: 'all', name: 'All parts', layout: 'table', shared: true }];

const PEOPLE = [
  { id: 'ana', name: 'Ana Moreno', kind: 'human · you' },
  { id: 'line-architect-1', name: 'line-architect-1', kind: 'agent' },
  { id: 'line-worker-1', name: 'line-worker-1', kind: 'agent' },
  { id: 'line-bot', name: 'line bot', kind: 'bot' },
];

/** A name's letters as the app writes them: its first two words' first letters, a number left out. */
const letters = (name: string) => {
  const words = name.split(/[\s-]+/).filter((one) => !/^\d+$/.test(one));
  return (words.length > 1 ? `${words[0]![0]}${words[1]![0]}` : (words[0] ?? '?').slice(0, 2)).toUpperCase();
};

function PartsTable({ app }: { app: MoonGlass }) {
  const [names, setNames] = useState<Record<string, string>>({});
  const [words, setWords] = useState<Record<string, string>>({ name: 'What the part is called on its drawing.' });
  const fields: Field[] = [
    { id: 'name', name: names.name ?? 'Part', width: 200 },
    { id: 'station', name: names.station ?? 'Station', width: 160 },
    { id: 'count', name: names.count ?? 'Count', width: 120, kind: 'number' },
  ];
  const source: TableSource = { fields, count: () => PARTS.length, read: (from, to) => PARTS.slice(from, to).map((one) => ({ ...one })) };
  return (
    <TableViews
      app={app}
      source={source}
      label="Parts"
      views={VIEWS}
      table={{ look: 'grid' }}
      columnMenu={{
        look: 'column',
        rename: (field, name) => {
          if (fields.some((one) => one.id !== field.id && one.name.toLowerCase() === name.toLowerCase())) return `Another column is called ${name}: give this one a name of its own.`;
          setNames((now) => ({ ...now, [field.id]: name }));
          app.toasts.add(`The column is called ${name}`);
        },
        words: (field) => words[field.id],
        onWords: (field, said) => setWords((now) => ({ ...now, [field.id]: said })),
      }}
    />
  );
}

export function addMenuLooks(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.menu-looks', name: 'Open view: Menus', paletteOnly: true, run: () => app.openView('menu-looks') });
  app.views.add({
    id: 'menu-looks',
    title: 'Menus',
    glyph: 'menu',
    home: 'main',
    body: {
      kind: 'custom',
      component: () => {
        const [paused, setPaused] = useState(false);
        const [order, setOrder] = useState<'placed' | 'newest' | 'priority'>('placed');
        const [dark, setDark] = useState(true);
        useEffect(() => {
          const lane = app.menus.add({
            id: 'demo.menus.lane',
            title: 'Ready',
            look: 'row',
            width: 320,
            items: () => [
              { kind: 'heading', label: 'Rules' },
              { id: 'rule', label: 'When a worker is free, the line bot moves the next car to Paint and gives it to a worker; on pass, to Final check.', face: { id: 'line-bot', name: 'line bot' }, wrap: true, run: () => app.toasts.add("The bot's rule for Ready") },
              { id: 'pause', label: paused ? 'Go on with the rule for Ready' : 'Pause the rule for Ready', mark: paused ? 'play' : 'pause', run: () => setPaused(!paused) },
              { id: 'change', label: 'Change this rule…', mark: 'pencil', run: () => app.toasts.add('Change the rule for Ready') },
              { id: 'add', label: 'Add a rule for Ready…', mark: 'plus', run: () => app.toasts.add('A new rule for Ready') },
              { kind: 'separator' },
              { kind: 'heading', label: 'Filter' },
              { id: 'words', label: 'Words…', run: () => app.toasts.add('Filter Ready by its words') },
              { kind: 'separator' },
              { kind: 'heading', label: 'Sort' },
              { id: 'placed', label: 'As placed', checked: order === 'placed', run: () => setOrder('placed') },
              { id: 'newest', label: 'Newest first', checked: order === 'newest', run: () => setOrder('newest') },
              { id: 'priority', label: 'Priority', checked: order === 'priority', run: () => setOrder('priority') },
            ],
          });
          const people = app.menus.add({
            id: 'demo.menus.people',
            title: 'Who takes part',
            look: 'people',
            width: 280,
            initials: letters,
            items: () => [
              ...PEOPLE.map((one) => ({ id: one.id, label: one.name, hint: one.kind, face: { id: one.id, name: one.name }, run: () => app.toasts.add(`${one.name} opened`) })),
              { kind: 'separator' as const },
              { id: 'add', label: 'Add a person, agent, bot or council', mark: 'plus', run: () => app.toasts.add('Somebody to add') },
            ],
          });
          return () => (lane(), people());
        }, [paused, order]);
        return (
          <div class="demo-menulooks">
            <div class="demo-menulooks-row">
              <button type="button" class="mg-button" data-menu="demo.menus.lane" aria-haspopup="menu" onClick={(event) => openMenuOf(event.currentTarget)}>
                Ready's menu
              </button>
              <button type="button" class="mg-button" data-menu="demo.menus.people" aria-haspopup="menu" onClick={(event) => openMenuOf(event.currentTarget)}>
                Who takes part
              </button>
              <span class="demo-menulooks-icons" data-part="icons">
                <IconButton label="Rename the page" icon="pencil" onPress={() => app.toasts.add('Rename the page')} />
                <IconButton label="Remove the page" icon="bin" disabled="A canvas keeps at least one page" onPress={() => app.toasts.add('The page removed')} />
                <IconButton label={dark ? 'Draw in light' : 'Draw in dark'} icon={dark ? 'sun' : 'moon'} onPress={() => setDark(!dark)} />
              </span>
            </div>
            <div class="demo-menulooks-table" data-part="parts">
              <PartsTable app={app} />
            </div>
          </div>
        );
      },
    },
  });
}
