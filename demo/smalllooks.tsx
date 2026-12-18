// The demo's Small looks (from the palette): what moonglass-212 set as the classic client has it. A row of views too long for
// its room, fading where it is cut, and one that fits; a page with its contents, a link to a website with the site's own
// icon, one with a globe and one whose icon does not come, a table and code plain, a page under it; a form's boxes to tick.

import { useState } from 'preact/hooks';
import type { MoonGlass } from '../src/core/app.ts';
import { Contents, Field, Glyph, IconButton, PageHead, Prose, TabsBlock, ViewTabs } from '../src/preact/index.ts';

const VIEWS = ['All', 'Late', 'Waiting on paint', 'By station', 'This week', 'Sent back', 'Night shift'];

/** A site's icon drawn here, so nothing is fetched. */
const SITE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="3" fill="#2f7d6b"/><path d="M4 11V5h8v6" fill="none" stroke="#fff" stroke-width="1.6"/></svg>')}`;
const iconOf = (href: string) => (href.includes('rims.example') ? SITE : href.includes('lost.example') ? 'data:image/png;base64,AAAA' : null);

const PAGE = `What the line waits on this week, with [the rims' maker](https://rims.example/), [the paint's](https://paint.example/) and
[a shop that closed](https://lost.example/).

## Stations

| Station | Waits on |
| --- | --- |
| Body | base coat |
| Wheels | the wider rim |

### What is asked

\`\`\`ts
const waits = stations.filter((one) => one.late); // 2
\`\`\`

## After

[Open questions](/questions)`;

function SmallLooks({ app }: { app: MoonGlass }) {
  const [at, setAt] = useState('All');
  const [open, setOpen] = useState(0);
  const [ticked, setTicked] = useState<readonly string[]>(['Body']);
  const tabs = (names: readonly string[]) => names.map((name) => ({ id: name, name, icon: <Glyph name={name === 'By station' ? 'board' : 'table'} /> }));
  return (
    <PageHead
      look="top"
      label="Small looks"
      title="Launch plan"
      icon={<Glyph name="page" />}
      actions={
        <>
          <IconButton label="Comment" icon="chat" look="worded" onPress={() => app.toasts.add('A comment')} />
          <IconButton label="Copy link" icon="link" onPress={() => app.toasts.add('Link copied')} />
          <IconButton label="Settings" icon="gear" onPress={() => app.toasts.add('Settings')} />
        </>
      }
    >
      <div class="demo-smalllooks">
        <div class="demo-smalllooks-rows">
          <div data-part="cut">
            <ViewTabs label="Orders" tabs={tabs(VIEWS)} at={at} onPick={setAt} />
          </div>
          <div data-part="fits">
            <ViewTabs label="Parts" tabs={tabs(VIEWS.slice(0, 2))} at="All" onPick={() => {}} />
          </div>
          <div data-part="block">
            <TabsBlock app={app} label="Shifts" open={open} onOpen={setOpen} tabs={VIEWS.map((title) => ({ title, body: `What is seen under ${title}.` }))} />
          </div>
          <Field look="form" label="Stations that stop" help="Tick each one.">
            <div role="group" data-part="ticks">
              {['Frame', 'Body', 'Paint', 'Wheels'].map((name) => (
                <label key={name}>
                  <input type="checkbox" checked={ticked.includes(name)} onChange={() => setTicked((was) => (was.includes(name) ? was.filter((one) => one !== name) : [...was, name]))} />
                  {name}
                </label>
              ))}
            </div>
          </Field>
        </div>
        <div class="demo-smalllooks-page">
          <Contents source={PAGE} id="small" />
          <Prose source={PAGE} id="small" plain sites={iconOf} pageBlock={(href) => (href === '/questions' ? { title: 'Open questions' } : null)} onLink={(href) => (app.toasts.add(`Open ${href}`), true)} />
        </div>
      </div>
    </PageHead>
  );
}

export function addSmallLooks(app: MoonGlass): void {
  app.commands.add({ id: 'view.open.small-looks', name: 'Open view: Small looks', paletteOnly: true, run: () => app.openView('small-looks') });
  app.views.add({ id: 'small-looks', title: 'Small looks', glyph: 'page', home: 'main', body: { kind: 'custom', component: () => <SmallLooks app={app} /> } });
}
