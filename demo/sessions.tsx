import { useMemo, useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { SessionList, type ChatSession } from '../src/preact/index.ts';

const here = { appId: 'shop', app: 'Workshop' };
const first = { ...here, id: '1', title: 'Friday deliveries', answers: 'Ada', lastUsed: '10:24', running: true };
const initial = [
  first,
  { ...here, id: '2', title: 'Stock check', answers: 'Lee', lastUsed: 'Yesterday', running: false },
  { ...here, id: '3', title: 'New supplier', answers: 'Ada', lastUsed: 'Monday', running: false },
  { appId: 'routes', app: 'Dispatch', id: '1', title: 'Friday route', answers: 'Jo', lastUsed: '09:40', running: false },
];
const key = (row: ChatSession) => row.appId + '/' + row.id;

function Sessions() {
  const [rows, setRows] = useState(initial);
  const [at, select] = useState<string | null>(key(first));
  const current = rows.find(row => key(row) === at) ?? null;
  const source = useMemo(() => ({
    ...here, rows: rows.filter(row => row.appId === here.appId),
    everywhere: async (words: string) => rows.filter(row =>
      [row.title, row.answers, row.app].some(text => text.toLowerCase().includes(words.toLowerCase()))),
  }), [rows]);
  return (
    <SessionList source={source} current={current} onOpen={row => select(key(row))}
      onNew={() => {
        const row = { ...first, id: crypto.randomUUID(), title: 'New session', lastUsed: 'Now', running: false };
        setRows([row, ...rows]);
        select(key(row));
      }}
      onRename={(row, title) => setRows(rows.map(one => key(one) === key(row) ? { ...one, title } : one))}
      onPutAway={row => { setRows(rows.filter(one => key(one) !== key(row))); select(null); }}>
      <div style={{ padding: '16px' }}>
        {current ? <><strong>{current.answers}</strong><p>{at === key(first) ? 'I’m checking Friday’s delivery times with the workshop.' :
          at === 'routes/1' ? 'The first stop on Friday is the workshop.' : 'What would you like to work on?'}</p></> : 'Choose a session or start a new one.'}
      </div>
    </SessionList>
  );
}

export function addSessions(app: MoonGlass) {
  app.commands.add({ id: 'view.open.sessions', name: 'Open view: Sessions', paletteOnly: true, run: () => app.openView('sessions') });
  app.views.add({ id: 'sessions', title: 'Sessions', glyph: 'list', home: 'main', body: { kind: 'custom', component: Sessions } });
}
